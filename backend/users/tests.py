from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from django.core.files.uploadedfile import SimpleUploadedFile

User = get_user_model()


class UserProfileValidationTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='member@example.com',
            email='member@example.com',
            password='StrongPass123!',
        )
        self.other_user = User.objects.create_user(
            username='other@example.com',
            email='other@example.com',
            password='StrongPass123!',
        )
        self.client.force_authenticate(user=self.user)

    def test_active_account_can_login_with_email(self):
        self.client.force_authenticate(user=None)
        response = self.client.post('/api/users/login/', {
            'email': self.user.email.upper(), 'password': 'StrongPass123!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_inactive_account_cannot_login(self):
        self.user.is_active = False
        self.user.save(update_fields=['is_active'])
        response = self.client.post('/api/users/login/', {
            'email': self.user.email, 'password': 'StrongPass123!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_profile_email_is_normalized(self):
        response = self.client.patch(
            '/api/users/profile/', {'email': '  MEMBER+updated@Example.com  '}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, 'member+updated@example.com')

    def test_profile_rejects_invalid_or_duplicate_email(self):
        invalid = self.client.patch(
            '/api/users/profile/', {'email': 'not-an-email'}, format='json'
        )
        self.assertEqual(invalid.status_code, status.HTTP_400_BAD_REQUEST)

        duplicate = self.client.patch(
            '/api/users/profile/', {'email': self.other_user.email}, format='json'
        )
        self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)

    def test_profile_rejects_unsupported_avatar_extension(self):
        file = SimpleUploadedFile('avatar.svg', b'<svg/>', content_type='image/svg+xml')
        response = self.client.patch(
            '/api/users/profile/', {'profile_image': file}, format='multipart'
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class RegistrationValidationTests(APITestCase):
    def test_registration_requires_valid_unique_email(self):
        response = self.client.post('/api/users/register/', {
            'first_name': 'Test',
            'last_name': 'User',
            'email': '',
            'password': 'StrongPass123!',
            'phone_number': '+963900000000',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        created = self.client.post('/api/users/register/', {
            'first_name': 'Test',
            'last_name': 'User',
            'email': 'new@example.com',
            'password': 'StrongPass123!',
            'phone_number': '+963900000000',
        }, format='json')
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
