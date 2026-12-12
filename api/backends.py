from django.contrib.auth.backends import BaseBackend
from .models import User


class MobileBackend(BaseBackend):
    """Authenticate using mobile number instead of username."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        mobile = username or kwargs.get('mobile')
        if not mobile or not password:
            return None
        try:
            user = User.objects.get(mobile=mobile)
            if user.check_password(password):
                return user
        except User.DoesNotExist:
            return None

    def get_user(self, user_id):
        try:
            return User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return None
