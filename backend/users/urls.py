from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import CustomTokenObtainPairView, RegisterView
from properties.marketplace_views import email_verification_request, email_verification_confirm, password_reset_request, password_reset_confirm, phone_verification_send, phone_verification_check

urlpatterns = [
    path('login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('register/', RegisterView.as_view(), name='register'),
    path('verify-email/request/', email_verification_request, name='verify-email-request'),
    path('verify-email/', email_verification_confirm, name='verify-email-confirm'),
    path('password-reset/', password_reset_request, name='password-reset'),
    path('password-reset/confirm/', password_reset_confirm, name='password-reset-confirm'),
    path('verify-phone/send/', phone_verification_send, name='verify-phone-send'),
    path('verify-phone/check/', phone_verification_check, name='verify-phone-check'),
]