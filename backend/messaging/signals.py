from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Message
from properties.models import UserNotification

@receiver(post_save, sender=Message)
def notify_message_receiver(sender, instance, created, **kwargs):
    if created:
        UserNotification.objects.create(user=instance.receiver, title='رسالة جديدة', body=f'لديك رسالة من {instance.sender.username}', url='/messages')
