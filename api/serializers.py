from rest_framework import serializers
from .models import User, Group, Member, Transaction, Split


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=4)

    class Meta:
        model  = User
        fields = ['id', 'name', 'mobile', 'password']

    def validate_mobile(self, value):
        if User.objects.filter(mobile=value).exists():
            raise serializers.ValidationError("Mobile number already registered.")
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            mobile   = validated_data['mobile'],
            name     = validated_data['name'],
            password = validated_data['password']
        )


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ['id', 'name', 'mobile']


class MemberSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model  = Member
        fields = ['id', 'user', 'joined_at']


class GroupSerializer(serializers.ModelSerializer):
    members    = MemberSerializer(source='memberships', many=True, read_only=True)
    created_by = UserSerializer(read_only=True)

    class Meta:
        model  = Group
        fields = ['id', 'name', 'code', 'created_by', 'members', 'created_at']


class CreateGroupSerializer(serializers.Serializer):
    name    = serializers.CharField(max_length=100)
    members = serializers.ListField(
        child=serializers.IntegerField(), required=False, default=[]
    )


class SplitSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model  = Split
        fields = ['id', 'user', 'amount']


class TransactionSerializer(serializers.ModelSerializer):
    paid_by = UserSerializer(read_only=True)
    splits  = SplitSerializer(many=True, read_only=True)

    class Meta:
        model  = Transaction
        fields = ['id', 'group', 'paid_by', 'description', 'amount', 'splits', 'created_at']


class AddExpenseSerializer(serializers.Serializer):
    group_id    = serializers.IntegerField()
    description = serializers.CharField(max_length=200)
    amount      = serializers.FloatField(min_value=0.01)
    member_ids  = serializers.ListField(
        child=serializers.IntegerField(), required=False, default=[]
    )


class SettleItemSerializer(serializers.Serializer):
    from_user = UserSerializer()
    to_user   = UserSerializer()
    amount    = serializers.FloatField()
