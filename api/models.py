from django.db import models
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager
import random
import string


class UserManager(BaseUserManager):
    def create_user(self, mobile, name, password=None):
        if not mobile:
            raise ValueError('Mobile number is required')
        user = self.model(mobile=mobile, name=name)
        user.set_password(password)
        user.save(using=self._db)
        return user


class User(AbstractBaseUser):
    name     = models.CharField(max_length=100)
    mobile   = models.CharField(max_length=15, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    # Required by AbstractBaseUser
    last_login = models.DateTimeField(null=True, blank=True)

    USERNAME_FIELD  = 'mobile'
    REQUIRED_FIELDS = ['name']

    objects = UserManager()

    def __str__(self):
        return f"{self.name} ({self.mobile})"


def generate_group_code():
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))


class Group(models.Model):
    name       = models.CharField(max_length=100)
    code       = models.CharField(max_length=6, unique=True, default=generate_group_code)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='created_groups')
    created_at = models.DateTimeField(auto_now_add=True)
    members    = models.ManyToManyField(User, through='Member', related_name='joined_groups')

    def __str__(self):
        return self.name


class Member(models.Model):
    group     = models.ForeignKey(Group, on_delete=models.CASCADE, related_name='memberships')
    user      = models.ForeignKey(User,  on_delete=models.CASCADE, related_name='memberships')
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('group', 'user')


class Transaction(models.Model):
    group       = models.ForeignKey(Group, on_delete=models.CASCADE, related_name='transactions')
    paid_by     = models.ForeignKey(User,  on_delete=models.CASCADE, related_name='paid_transactions')
    description = models.CharField(max_length=200)
    amount      = models.FloatField()
    created_at  = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.description} - ₹{self.amount}"


class Split(models.Model):
    transaction = models.ForeignKey(Transaction, on_delete=models.CASCADE, related_name='splits')
    user        = models.ForeignKey(User, on_delete=models.CASCADE, related_name='splits')
    amount      = models.FloatField()
