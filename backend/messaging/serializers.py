from rest_framework import serializers
from .models import Message
from django.contrib.auth import get_user_model

User = get_user_model()


def _format_full_name(user):
    if not user:
        return ''
    full = f"{(user.first_name or '').strip()} {(user.last_name or '').strip()}".strip()
    return full or user.username


class MessageSerializer(serializers.ModelSerializer):
    receiver = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True))
    content = serializers.CharField(max_length=3000, trim_whitespace=True)
    sender_name = serializers.ReadOnlyField(source='sender.username')
    receiver_name = serializers.ReadOnlyField(source='receiver.username')
    sender_full_name = serializers.SerializerMethodField()
    receiver_full_name = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            'id',
            'sender',
            'sender_name',
            'sender_full_name',
            'receiver',
            'receiver_name',
            'receiver_full_name',
            'content',
            'timestamp',
            'is_delivered',
            'is_read',
        ]
        read_only_fields = ['id', 'sender', 'timestamp']

    def validate_receiver(self, value):
        request = self.context.get('request')
        if request and request.user.is_authenticated and value.pk == request.user.pk:
            raise serializers.ValidationError('لا يمكنك إرسال رسالة إلى حسابك الشخصي.')
        if not value.is_active:
            raise serializers.ValidationError('هذا الحساب غير متاح لاستقبال الرسائل.')
        return value

    def get_sender_full_name(self, obj):
        return _format_full_name(obj.sender)

    def get_receiver_full_name(self, obj):
        return _format_full_name(obj.receiver)