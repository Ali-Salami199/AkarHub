from rest_framework import serializers
from .models import Property, PropertyImage, PropertyComment


class BlankableDecimalField(serializers.DecimalField):
    """Treat an empty multipart field as null for optional numeric values."""

    def to_internal_value(self, data):
        if data == '':
            return None
        return super().to_internal_value(data)


class BlankableIntegerField(serializers.IntegerField):
    """Treat an empty multipart field as null for optional integer values."""

    def to_internal_value(self, data):
        if data == '':
            return None
        return super().to_internal_value(data)


class PropertyImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyImage
        fields = ['id', 'image', 'uploaded_at']


class PropertyCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = PropertyComment
        fields = ['id', 'author', 'author_name', 'content', 'created_at']
        read_only_fields = ['id', 'author', 'author_name', 'created_at']

    def get_author_name(self, obj):
        full = f"{obj.author.first_name} {obj.author.last_name}".strip()
        return full if full else obj.author.username


class PropertySerializer(serializers.ModelSerializer):
    latitude = BlankableDecimalField(max_digits=9, decimal_places=6, required=False, allow_null=True)
    longitude = BlankableDecimalField(max_digits=9, decimal_places=6, required=False, allow_null=True)
    area_sqm = BlankableDecimalField(max_digits=10, decimal_places=2, required=False, allow_null=True)
    bedrooms = BlankableIntegerField(required=False, allow_null=True, min_value=0, max_value=32767)
    bathrooms = BlankableIntegerField(required=False, allow_null=True, min_value=0, max_value=32767)
    owner_id = serializers.IntegerField(source='owner.id', read_only=True)
    owner_name = serializers.SerializerMethodField()
    owner_first_name = serializers.CharField(source='owner.first_name', read_only=True)
    owner_last_name = serializers.CharField(source='owner.last_name', read_only=True)
    owner_is_verified = serializers.BooleanField(source='owner.is_verified', read_only=True)
    images = PropertyImageSerializer(many=True, read_only=True)
    likes_count = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    comments = PropertyCommentSerializer(many=True, read_only=True)

    class Meta:
        model = Property
        fields = [
            'id',
            'owner',
            'owner_id',
            'owner_name',
            'owner_first_name',
            'owner_last_name',
            'owner_is_verified',
            'title',
            'description',
            'listing_type',
            'property_type',
            'governorate',
            'city',
            'neighborhood',
            'area_sqm',
            'bedrooms',
            'bathrooms',
            'floor_number',
            'furnishing',
            'price',
            'currency',
            'is_negotiable',
            'is_active',
            'moderation_status',
            'latitude',
            'longitude',
            'rejection_reason',
            'images',
            'likes_count',
            'is_liked',
            'comments',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id', 'owner', 'owner_id', 'owner_is_verified', 'created_at',
            'updated_at', 'likes_count', 'is_liked', 'comments', 'is_active', 'moderation_status', 'rejection_reason',
        ]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError('يجب أن يكون السعر أكبر من الصفر.')
        return value

    def validate_area_sqm(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError('يجب أن تكون المساحة أكبر من الصفر.')
        return value

    def get_owner_name(self, obj):
        full = f"{obj.owner.first_name} {obj.owner.last_name}".strip()
        return full if full else obj.owner.username

    def get_likes_count(self, obj):
        return obj.likes.count()

    def get_is_liked(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return any(liked_user.id == request.user.id for liked_user in obj.likes.all())
        return False
