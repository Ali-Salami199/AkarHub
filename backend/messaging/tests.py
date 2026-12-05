from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Message

User = get_user_model()


class MessageValidationTests(APITestCase):
    def setUp(self):
        self.sender = User.objects.create_user(
            username='sender@example.com', email='sender@example.com', password='StrongPass123!'
        )
        self.receiver = User.objects.create_user(
            username='receiver@example.com', email='receiver@example.com', password='StrongPass123!'
        )
        self.client.force_authenticate(user=self.sender)

    def test_user_can_message_another_active_user(self):
        response = self.client.post('/api/messages/', {
            'receiver': self.receiver.id, 'content': 'هل العقار ما زال متاحاً؟'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Message.objects.count(), 1)

    def test_user_cannot_message_self(self):
        response = self.client.post('/api/messages/', {
            'receiver': self.sender.id, 'content': 'رسالة لنفسي'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Message.objects.count(), 0)

    def test_message_content_is_limited(self):
        response = self.client.post('/api/messages/', {
            'receiver': self.receiver.id, 'content': 'x' * 3001
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
