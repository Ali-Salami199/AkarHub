from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase, APIClient

from .models import Property

User = get_user_model()


class PublicMarketplaceTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='owner@example.com', email='owner@example.com', password='StrongPass123!',
            first_name='مالك', last_name='العقار',
        )
        self.property = Property.objects.create(
            owner=self.owner,
            title='شقة واسعة في المزة',
            listing_type='للبيع',
            property_type='شقة',
            governorate='دمشق',
            city='دمشق',
            neighborhood='المزة',
            price='85000',
            currency='USD',
            area_sqm='135',
            bedrooms=3,
            bathrooms=2,
            moderation_status='APPROVED',
        )

    def test_anonymous_user_can_browse_and_filter_listings(self):
        response = self.client.get('/api/properties/?q=المزة&currency=USD&page_size=12')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.data.get('results', response.data)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['property_type'], 'شقة')
        self.assertEqual(rows[0]['owner_name'], 'مالك العقار')
        self.assertNotIn('phone_number', rows[0])

    def test_anonymous_user_can_open_property_details(self):
        response = self.client.get(f'/api/properties/{self.property.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['currency'], 'USD')

    def test_anonymous_user_cannot_create_listing(self):
        response = self.client.post('/api/properties/', {
            'title': 'عقار جديد', 'listing_type': 'للبيع', 'price': '1000',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_authenticated_user_can_create_listing(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post('/api/properties/', {
            'title': 'منزل في حمص',
            'listing_type': 'للبيع',
            'property_type': 'منزل',
            'governorate': 'حمص',
            'city': 'حمص',
            'price': '45000',
            'currency': 'USD',
            'is_negotiable': True,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['owner_id'], self.owner.id)

    def test_mine_filter_returns_only_authenticated_users_listings(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.get('/api/properties/?mine=1&page_size=48')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.data.get('results', response.data)
        self.assertEqual([row['id'] for row in rows], [self.property.id])

    def test_non_owner_cannot_edit_property(self):
        other_user = User.objects.create_user(
            username='other@example.com', email='other@example.com', password='StrongPass123!',
        )
        self.client.force_authenticate(user=other_user)
        response = self.client.patch(
            f'/api/properties/{self.property.id}/', {'title': 'تعديل غير مصرح'}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.property.refresh_from_db()
        self.assertEqual(self.property.title, 'شقة واسعة في المزة')
    def test_inactive_listing_is_hidden_from_public_detail_but_visible_to_owner(self):
        self.property.is_active = False
        self.property.save(update_fields=['is_active'])

        anonymous_response = self.client.get(f'/api/properties/{self.property.id}/')
        self.assertEqual(anonymous_response.status_code, status.HTTP_404_NOT_FOUND)

        self.client.force_authenticate(user=self.owner)
        owner_response = self.client.get(f'/api/properties/{self.property.id}/')
        self.assertEqual(owner_response.status_code, status.HTTP_200_OK)

    def test_price_and_area_filters_are_applied(self):
        response = self.client.get('/api/properties/?min_price=80000&max_price=90000&min_area=100&currency=USD')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.data.get('results', response.data)
        self.assertEqual([row['id'] for row in rows], [self.property.id])
    def test_owner_cannot_override_moderation_status(self):
        self.property.is_active = False
        self.property.save(update_fields=['is_active'])
        self.client.force_authenticate(user=self.owner)

        response = self.client.patch(
            f'/api/properties/{self.property.id}/', {'is_active': True}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.property.refresh_from_db()
        self.assertFalse(self.property.is_active)

    def test_optional_numeric_fields_can_be_cleared(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.patch(
            f'/api/properties/{self.property.id}/',
            {'area_sqm': '', 'bedrooms': '', 'bathrooms': ''},
            format='multipart',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertIsNone(response.data['area_sqm'])
        self.assertIsNone(response.data['bedrooms'])
        self.assertIsNone(response.data['bathrooms'])
    def test_favorites_filter_requires_login_and_returns_liked_listings(self):
        anonymous_response = self.client.get('/api/properties/?favorites=1')
        self.assertEqual(anonymous_response.status_code, status.HTTP_200_OK)
        anonymous_rows = anonymous_response.data.get('results', anonymous_response.data)
        self.assertEqual(anonymous_rows, [])

        other_user = User.objects.create_user(
            username='fan@example.com', email='fan@example.com', password='StrongPass123!',
        )
        self.property.likes.add(other_user)
        self.client.force_authenticate(user=other_user)
        response = self.client.get('/api/properties/?favorites=1')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.data.get('results', response.data)
        self.assertEqual([row['id'] for row in rows], [self.property.id])
        self.assertTrue(rows[0]['is_liked'])
    def test_listing_is_hidden_when_owner_account_is_deactivated(self):
        self.owner.is_active = False
        self.owner.save(update_fields=['is_active'])

        list_response = self.client.get('/api/properties/')
        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        rows = list_response.data.get('results', list_response.data)
        self.assertEqual(rows, [])

        detail_response = self.client.get(f'/api/properties/{self.property.id}/')
        self.assertEqual(detail_response.status_code, status.HTTP_404_NOT_FOUND)
    def test_price_range_requires_a_selected_currency(self):
        response = self.client.get('/api/properties/?min_price=80000')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.data.get('results', response.data)
        self.assertEqual(rows, [])



class LaunchTrustFeaturesTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username='owner2', email='owner2@example.com', password='StrongPass123!')
        self.viewer = User.objects.create_user(username='viewer2', email='viewer2@example.com', password='StrongPass123!')
        self.prop = Property.objects.create(owner=self.owner, title='منزل للاختبار', price='50000', moderation_status='APPROVED')

    def test_pending_listing_is_not_public(self):
        self.prop.moderation_status = 'PENDING'; self.prop.save()
        response = self.client.get(f'/api/properties/{self.prop.id}/')
        self.assertEqual(response.status_code, 404)

    def test_authenticated_user_can_report_listing_once(self):
        self.client.force_authenticate(self.viewer)
        first = self.client.post(f'/api/properties/{self.prop.id}/report/', {'reason':'FAKE','details':'معلومات غير صحيحة'}, format='json')
        second = self.client.post(f'/api/properties/{self.prop.id}/report/', {'reason':'FAKE'}, format='json')
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 409)

    def test_user_can_save_search(self):
        self.client.force_authenticate(self.viewer)
        response = self.client.post('/api/properties/saved-searches/', {'name':'شقق دمشق','filters':{'governorate':'دمشق'}}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['filters']['governorate'], 'دمشق')
