from django.contrib import admin
from .models import Property, PropertyImage, PropertyComment, PropertyReport, SavedSearch, UserNotification

class PropertyImageInline(admin.TabularInline):
    model = PropertyImage
    extra = 0

@admin.register(Property)
class PropertyAdmin(admin.ModelAdmin):
    list_display = ('title','listing_type','property_type','governorate','city','price','currency','moderation_status','is_active','created_at')
    list_filter = ('moderation_status','is_active','listing_type','property_type','governorate','currency')
    search_fields = ('title','description','city','neighborhood','owner__email')
    list_editable = ('moderation_status','is_active')
    readonly_fields = ('created_at','updated_at')
    inlines = [PropertyImageInline]
    actions = ['approve_listings','reject_listings']
    @admin.action(description='قبول الإعلانات المحددة')
    def approve_listings(self, request, queryset):
        for item in queryset: item.moderation_status='APPROVED'; item.is_active=True; item.save(update_fields=['moderation_status','is_active','updated_at'])
    @admin.action(description='رفض الإعلانات المحددة')
    def reject_listings(self, request, queryset):
        for item in queryset: item.moderation_status='REJECTED'; item.is_active=False; item.save(update_fields=['moderation_status','is_active','updated_at'])

@admin.register(PropertyReport)
class PropertyReportAdmin(admin.ModelAdmin):
    list_display=('property','reporter','reason','status','created_at')
    list_filter=('status','reason')
    search_fields=('property__title','reporter__username','details')

admin.site.register(PropertyComment)
admin.site.register(SavedSearch)
admin.site.register(UserNotification)
