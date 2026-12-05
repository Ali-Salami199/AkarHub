from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Property(models.Model):
    LISTING_TYPE_CHOICES = [
        ('للبيع', 'للبيع'),
        ('للإيجار', 'للإيجار'),
    ]
    PROPERTY_TYPE_CHOICES = [
        ('شقة', 'شقة'),
        ('منزل', 'منزل'),
        ('فيلا', 'فيلا'),
        ('أرض', 'أرض'),
        ('محل تجاري', 'محل تجاري'),
        ('مكتب', 'مكتب'),
        ('مزرعة', 'مزرعة'),
        ('مستودع', 'مستودع'),
        ('أخرى', 'أخرى'),
    ]
    CURRENCY_CHOICES = [
        ('USD', 'دولار أمريكي'),
        ('SYP', 'ليرة سورية'),
    ]
    FURNISHING_CHOICES = [
        ('غير مفروش', 'غير مفروش'),
        ('مفروش', 'مفروش'),
        ('نصف مفروش', 'نصف مفروش'),
    ]

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='properties',
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    listing_type = models.CharField(
        max_length=20,
        choices=LISTING_TYPE_CHOICES,
        default='للبيع',
    )
    property_type = models.CharField(
        max_length=30,
        choices=PROPERTY_TYPE_CHOICES,
        default='شقة',
    )
    governorate = models.CharField(max_length=100, blank=True, default='')
    city = models.CharField(max_length=100, blank=True, default='')
    neighborhood = models.CharField(max_length=120, blank=True, default='')
    price = models.DecimalField(
        max_digits=18,
        decimal_places=2,
        validators=[MinValueValidator(0)],
    )
    currency = models.CharField(max_length=4, choices=CURRENCY_CHOICES, default='USD')
    is_negotiable = models.BooleanField(default=False)
    area_sqm = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0)],
    )
    bedrooms = models.PositiveSmallIntegerField(null=True, blank=True)
    bathrooms = models.PositiveSmallIntegerField(null=True, blank=True)
    floor_number = models.CharField(max_length=20, blank=True, default='')
    furnishing = models.CharField(
        max_length=20,
        choices=FURNISHING_CHOICES,
        blank=True,
        default='',
    )
    likes = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='liked_properties',
        blank=True,
    )
    is_active = models.BooleanField(default=True, db_index=True)
    moderation_status = models.CharField(max_length=16, choices=[('PENDING','قيد المراجعة'),('APPROVED','مقبول'),('REJECTED','مرفوض')], default='PENDING', db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    rejection_reason = models.CharField(max_length=300, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['listing_type', 'governorate']),
            models.Index(fields=['property_type', 'city']),
            models.Index(fields=['price']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"{self.title} ({self.listing_type}) - {self.governorate}"


class PropertyImage(models.Model):
    property = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name='images',
    )
    image = models.ImageField(upload_to='properties/gallery/')
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['uploaded_at', 'id']

    def __str__(self):
        return f"Image {self.id} for {self.property.title}"


class PropertyComment(models.Model):
    property = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name='comments',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='property_comments',
    )
    content = models.TextField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"Comment by {self.author} on {self.property_id}"


class PropertyReport(models.Model):
    REASONS = [('FAKE','إعلان وهمي'),('DUPLICATE','إعلان مكرر'),('WRONG_PRICE','سعر مضلل'),('OTHER','سبب آخر')]
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='reports')
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    reason = models.CharField(max_length=20, choices=REASONS)
    details = models.CharField(max_length=1000, blank=True)
    status = models.CharField(max_length=12, choices=[('OPEN','مفتوح'),('REVIEWED','تمت المراجعة'),('DISMISSED','مغلق')], default='OPEN')
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        constraints = [models.UniqueConstraint(fields=['property','reporter'], name='unique_property_reporter')]


class SavedSearch(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='saved_searches')
    name = models.CharField(max_length=100, blank=True)
    filters = models.JSONField(default=dict)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)


class UserNotification(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=180)
    body = models.CharField(max_length=500, blank=True)
    url = models.CharField(max_length=300, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering = ['-created_at']
