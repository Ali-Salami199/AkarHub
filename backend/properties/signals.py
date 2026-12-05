from django.db.models.signals import post_save
from django.dispatch import receiver
from django.db.models import Q
from .models import Property, UserNotification

@receiver(post_save, sender=Property)
def notify_saved_search_matches(sender, instance, created, **kwargs):
    if instance.moderation_status != 'APPROVED' or not instance.is_active:
        return
    # Avoid duplicate alerts when a moderator edits an already-approved listing.
    from .models import SavedSearch
    searches = SavedSearch.objects.filter(is_active=True).exclude(user=instance.owner).select_related('user')
    for saved in searches:
        filters = saved.filters or {}
        checks = [('governorate','governorate'),('city','city'),('property_type','property_type'),('listing_type','listing_type')]
        if all(not filters.get(key) or str(filters[key]).casefold() == str(getattr(instance, field)).casefold() for key,field in checks):
            url = f'/property/{instance.pk}'
            if not UserNotification.objects.filter(user=saved.user, url=url, title='عقار جديد يطابق بحثك').exists():
                UserNotification.objects.create(user=saved.user, title='عقار جديد يطابق بحثك', body=instance.title, url=url)
