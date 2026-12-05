from decimal import Decimal, InvalidOperation

from django.db.models import Q
from PIL import Image, UnidentifiedImageError
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from .models import Property, PropertyImage, PropertyComment
from .permissions import IsOwnerOrReadOnly
from .serializers import PropertySerializer, PropertyCommentSerializer
from .pagination import PropertyPagination


MAX_PROPERTY_IMAGES = 10
MAX_IMAGE_SIZE = 8 * 1024 * 1024
ALLOWED_IMAGE_FORMATS = {'JPEG', 'PNG', 'WEBP'}


class PropertyCreateThrottle(UserRateThrottle):
    scope = 'property_create'


def _validate_uploaded_images(files, existing_count=0):
    if existing_count + len(files) > MAX_PROPERTY_IMAGES:
        raise ValidationError({
            'images': f'يمكن إضافة {MAX_PROPERTY_IMAGES} صور كحد أقصى للعقار الواحد.'
        })

    for uploaded in files:
        if uploaded.size > MAX_IMAGE_SIZE:
            raise ValidationError({'images': 'يجب ألا يتجاوز حجم الصورة الواحدة 8 ميغابايت.'})
        try:
            with Image.open(uploaded) as image:
                if image.format not in ALLOWED_IMAGE_FORMATS:
                    raise ValidationError({'images': 'الصيغ المدعومة هي JPG وPNG وWEBP فقط.'})
                image.verify()
        except (UnidentifiedImageError, OSError, ValueError):
            raise ValidationError({'images': 'أحد الملفات المحددة ليس صورة صالحة.'})
        finally:
            uploaded.seek(0)


class PropertyListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertySerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    pagination_class = PropertyPagination

    def get_throttles(self):
        throttles = super().get_throttles()
        if self.request.method == 'POST':
            throttles.append(PropertyCreateThrottle())
        return throttles

    def get_queryset(self):
        queryset = (
            Property.objects.all()
            .select_related('owner')
            .prefetch_related('images', 'likes', 'comments__author')
            .order_by('-created_at')
        )
        params = self.request.query_params
        mine = (params.get('mine') or '').lower() in {'1', 'true', 'yes'}
        if mine:
            if not self.request.user.is_authenticated:
                return queryset.none()
            queryset = queryset.filter(owner=self.request.user)
        else:
            queryset = queryset.filter(is_active=True, moderation_status='APPROVED', owner__is_active=True)

        favorites_only = (params.get('favorites') or '').lower() in {'1', 'true', 'yes'}
        if favorites_only:
            if not self.request.user.is_authenticated:
                return queryset.none()
            queryset = queryset.filter(likes=self.request.user)

        text_query = (params.get('q') or params.get('search') or '').strip()
        if text_query:
            queryset = queryset.filter(
                Q(title__icontains=text_query)
                | Q(description__icontains=text_query)
                | Q(governorate__icontains=text_query)
                | Q(city__icontains=text_query)
                | Q(neighborhood__icontains=text_query)
                | Q(property_type__icontains=text_query)
            )

        exact_filters = {
            'listing_type': 'listing_type',
            'governorate': 'governorate',
            'property_type': 'property_type',
            'furnishing': 'furnishing',
        }
        for parameter, field in exact_filters.items():
            value = (params.get(parameter) or '').strip()
            if value and value.upper() != 'ALL':
                queryset = queryset.filter(**{f'{field}__iexact': value})

        city = (params.get('city') or '').strip()
        if city:
            queryset = queryset.filter(
                Q(city__icontains=city) | Q(neighborhood__icontains=city) | Q(governorate__icontains=city)
            )

        currency = (params.get('currency') or '').strip().upper()
        has_price_range = bool(params.get('min_price') or params.get('max_price'))
        if has_price_range and currency not in {'SYP', 'USD'}:
            # Numeric comparisons across unlike currencies are not meaningful.
            return queryset.none()
        if currency in {'SYP', 'USD'}:
            queryset = queryset.filter(currency=currency)

        numeric_filters = {
            'min_price': ('price__gte', Decimal),
            'max_price': ('price__lte', Decimal),
            'min_area': ('area_sqm__gte', Decimal),
            'max_area': ('area_sqm__lte', Decimal),
            'bedrooms': ('bedrooms__gte', int),
        }
        for parameter, (lookup, converter) in numeric_filters.items():
            raw_value = params.get(parameter)
            if raw_value in (None, ''):
                continue
            try:
                value = converter(raw_value)
                queryset = queryset.filter(**{lookup: value})
            except (ValueError, InvalidOperation, TypeError):
                # An invalid optional filter is ignored rather than failing the whole search.
                continue

        # Optional coordinate bounding box for map-based nearby searches.
        try:
            lat, lon = params.get('latitude'), params.get('longitude')
            if lat and lon:
                lat, lon = Decimal(lat), Decimal(lon)
                if -90 <= lat <= 90 and -180 <= lon <= 180:
                    queryset = queryset.filter(latitude__gte=lat-Decimal('0.03'), latitude__lte=lat+Decimal('0.03'), longitude__gte=lon-Decimal('0.03'), longitude__lte=lon+Decimal('0.03'))
        except (InvalidOperation, TypeError):
            pass

        ordering = params.get('ordering', '-created_at')
        allowed_ordering = {
            '-created_at', 'created_at', 'price', '-price',
            'area_sqm', '-area_sqm',
        }
        if ordering in allowed_ordering:
            queryset = queryset.order_by(ordering, '-id')

        return queryset

    def perform_create(self, serializer):
        images = self.request.FILES.getlist('images')
        _validate_uploaded_images(images)
        prop = serializer.save(owner=self.request.user, moderation_status='PENDING')
        for image in images:
            PropertyImage.objects.create(property=prop, image=image)


class PropertyDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PropertySerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        queryset = (
            Property.objects.select_related('owner')
            .prefetch_related('images', 'likes', 'comments__author')
        )
        # Listings hidden by their owner or a moderator must not remain publicly
        # reachable through a guessed detail URL. Owners can still manage them.
        if self.request.user.is_authenticated:
            return queryset.filter(Q(is_active=True, moderation_status='APPROVED', owner__is_active=True) | Q(owner=self.request.user))
        return queryset.filter(is_active=True, moderation_status='APPROVED', owner__is_active=True)

    def perform_update(self, serializer):
        prop = self.get_object()
        raw_deleted_ids = (
            self.request.data.getlist('deleted_image_ids')
            if hasattr(self.request.data, 'getlist')
            else self.request.data.get('deleted_image_ids', [])
        )
        if isinstance(raw_deleted_ids, (str, int)):
            raw_deleted_ids = [raw_deleted_ids]

        valid_ids = []
        for item in raw_deleted_ids:
            try:
                valid_ids.append(int(item))
            except (TypeError, ValueError):
                continue

        new_images = self.request.FILES.getlist('images')
        current_count = prop.images.count()
        images_to_remove = prop.images.filter(id__in=valid_ids).count()
        _validate_uploaded_images(new_images, max(0, current_count - images_to_remove))
        PropertyImage.objects.filter(property=prop, id__in=valid_ids).delete()

        prop = serializer.save(moderation_status='PENDING')
        for image in new_images:
            PropertyImage.objects.create(property=prop, image=image)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def toggle_property_like(request, pk):
    prop = get_object_or_404(Property, pk=pk, is_active=True)
    user = request.user

    if prop.likes.filter(id=user.id).exists():
        prop.likes.remove(user)
        is_liked = False
    else:
        prop.likes.add(user)
        is_liked = True

    return Response(
        {'likes_count': prop.likes.count(), 'is_liked': is_liked},
        status=status.HTTP_200_OK,
    )


class PropertyCommentListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyCommentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PropertyComment.objects.filter(
            property_id=self.kwargs['pk'],
            property__is_active=True,
        ).select_related('author')

    def perform_create(self, serializer):
        prop = get_object_or_404(Property, pk=self.kwargs['pk'], is_active=True)
        serializer.save(property=prop, author=self.request.user)
