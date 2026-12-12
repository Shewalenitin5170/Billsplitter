from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db import transaction as db_transaction

from .models import User, Group, Member, Transaction, Split
from .serializers import (
    RegisterSerializer, UserSerializer,
    GroupSerializer, CreateGroupSerializer,
    TransactionSerializer, AddExpenseSerializer
)


# ── Helpers ────────────────────────────────────────────────────────────────────

def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access':  str(refresh.access_token),
    }


def min_cash_flow(balances):
    """Return minimum transactions to settle all debts."""
    creditors = sorted([(v, k) for k, v in balances.items() if v > 0], reverse=True)
    debtors   = sorted([(abs(v), k) for k, v in balances.items() if v < 0], reverse=True)
    result = []
    i, j = 0, 0
    while i < len(creditors) and j < len(debtors):
        credit_amt, creditor_id = creditors[i]
        debt_amt,   debtor_id   = debtors[j]
        settled = min(credit_amt, debt_amt)
        result.append({'from_id': debtor_id, 'to_id': creditor_id, 'amount': round(settled, 2)})
        creditors[i] = (credit_amt - settled, creditor_id)
        debtors[j]   = (debt_amt   - settled, debtor_id)
        if creditors[i][0] < 0.01:
            i += 1
        if debtors[j][0] < 0.01:
            j += 1
    return result


# ── Auth Views ─────────────────────────────────────────────────────────────────

class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user   = serializer.save()
            tokens = get_tokens_for_user(user)
            return Response({
                'user':  UserSerializer(user).data,
                'token': tokens['access'],
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        mobile   = request.data.get('mobile')
        password = request.data.get('password')
        user = authenticate(request, username=mobile, password=password)
        if user:
            tokens = get_tokens_for_user(user)
            return Response({
                'user':  UserSerializer(user).data,
                'token': tokens['access'],
            })
        return Response({'error': 'Invalid mobile number or password.'}, status=status.HTTP_401_UNAUTHORIZED)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


# ── Group Views ────────────────────────────────────────────────────────────────

class GroupListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Groups where user is creator OR member
        groups = Group.objects.filter(
            memberships__user=request.user
        ).distinct().prefetch_related('memberships__user', 'created_by')
        return Response(GroupSerializer(groups, many=True).data)

    def post(self, request):
        serializer = CreateGroupSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        name       = serializer.validated_data['name']
        member_ids = serializer.validated_data.get('members', [])

        with db_transaction.atomic():
            group = Group.objects.create(name=name, created_by=request.user)
            # Always add creator as member
            Member.objects.create(group=group, user=request.user)
            # Add other members
            for uid in member_ids:
                if uid != request.user.id:
                    try:
                        u = User.objects.get(id=uid)
                        Member.objects.get_or_create(group=group, user=u)
                    except User.DoesNotExist:
                        pass

        group.refresh_from_db()
        return Response(GroupSerializer(group).data, status=status.HTTP_201_CREATED)


class GroupDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, group_id):
        try:
            group = Group.objects.get(id=group_id, created_by=request.user)
        except Group.DoesNotExist:
            return Response({'error': 'Group not found or you are not the owner.'}, status=status.HTTP_404_NOT_FOUND)
        group.delete()   # CASCADE deletes members, transactions, splits
        return Response({'message': 'Group deleted successfully.'})


class JoinGroupView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        code = request.data.get('code', '').strip().upper()
        try:
            group = Group.objects.get(code=code)
        except Group.DoesNotExist:
            return Response({'error': 'Invalid group code.'}, status=status.HTTP_404_NOT_FOUND)

        _, created = Member.objects.get_or_create(group=group, user=request.user)
        if not created:
            return Response({'error': 'You are already a member of this group.'}, status=status.HTTP_400_BAD_REQUEST)

        return Response(GroupSerializer(group).data, status=status.HTTP_201_CREATED)


# ── Transaction Views ──────────────────────────────────────────────────────────

class AddExpenseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AddExpenseSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        group_id    = serializer.validated_data['group_id']
        description = serializer.validated_data['description']
        amount      = serializer.validated_data['amount']
        member_ids  = serializer.validated_data.get('member_ids', [])

        try:
            group = Group.objects.get(id=group_id, memberships__user=request.user)
        except Group.DoesNotExist:
            return Response({'error': 'Group not found.'}, status=status.HTTP_404_NOT_FOUND)

        all_members = list(group.members.all())
        if not all_members:
            return Response({'error': 'Group has no members.'}, status=status.HTTP_400_BAD_REQUEST)

        # If specific members selected, use them; otherwise split among all
        if member_ids:
            selected = [m for m in all_members if m.id in member_ids]
            if not selected:
                return Response({'error': 'No valid members selected.'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            selected = all_members

        share = round(amount / len(selected), 2)

        with db_transaction.atomic():
            txn = Transaction.objects.create(
                group=group, paid_by=request.user,
                description=description, amount=amount
            )
            for member in selected:
                Split.objects.create(transaction=txn, user=member, amount=share)

        return Response(TransactionSerializer(txn).data, status=status.HTTP_201_CREATED)


class GroupExpensesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        try:
            group = Group.objects.get(id=group_id, memberships__user=request.user)
        except Group.DoesNotExist:
            return Response({'error': 'Group not found.'}, status=status.HTTP_404_NOT_FOUND)

        transactions = Transaction.objects.filter(group=group).prefetch_related('splits__user', 'paid_by').order_by('-created_at')
        return Response(TransactionSerializer(transactions, many=True).data)


class HistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # All transactions across groups the user is a member of
        transactions = Transaction.objects.filter(
            group__memberships__user=request.user
        ).prefetch_related('splits__user', 'paid_by', 'group').order_by('-created_at').distinct()
        return Response(TransactionSerializer(transactions, many=True).data)


class SettleUpView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, group_id):
        try:
            group = Group.objects.get(id=group_id, memberships__user=request.user)
        except Group.DoesNotExist:
            return Response({'error': 'Group not found.'}, status=status.HTTP_404_NOT_FOUND)

        members = list(group.members.all())
        # Build balance map: positive = owed money, negative = owes money
        balances = {m.id: 0.0 for m in members}

        transactions = Transaction.objects.filter(group=group).prefetch_related('splits')
        for txn in transactions:
            balances[txn.paid_by_id] = balances.get(txn.paid_by_id, 0) + txn.amount
            for split in txn.splits.all():
                balances[split.user_id] = balances.get(split.user_id, 0) - split.amount

        settlements = min_cash_flow(balances)

        # Enrich with user objects
        user_map = {m.id: m for m in members}
        result = []
        for s in settlements:
            if s['amount'] > 0.01:
                result.append({
                    'from_user': UserSerializer(user_map[s['from_id']]).data,
                    'to_user':   UserSerializer(user_map[s['to_id']]).data,
                    'amount':    s['amount']
                })

        return Response(result)
