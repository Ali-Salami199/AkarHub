from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion

def approve_existing_active_listings(apps, schema_editor):
    Property = apps.get_model('properties', 'Property')
    Property.objects.filter(is_active=True).update(moderation_status='APPROVED')

class Migration(migrations.Migration):
    dependencies = [('properties','0009_alter_property_options_alter_propertyimage_options_and_more'), migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations = [
        migrations.AddField(model_name='property', name='moderation_status', field=models.CharField(choices=[('PENDING','قيد المراجعة'),('APPROVED','مقبول'),('REJECTED','مرفوض')], db_index=True, default='PENDING', max_length=16)),
        migrations.AddField(model_name='property', name='latitude', field=models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True)),
        migrations.AddField(model_name='property', name='longitude', field=models.DecimalField(blank=True, decimal_places=6, max_digits=9, null=True)),
        migrations.RunPython(approve_existing_active_listings, migrations.RunPython.noop),
        migrations.AddField(model_name='property', name='rejection_reason', field=models.CharField(blank=True, default='', max_length=300)),
        migrations.CreateModel(name='PropertyReport', fields=[('id',models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),('reason',models.CharField(choices=[('FAKE','إعلان وهمي'),('DUPLICATE','إعلان مكرر'),('WRONG_PRICE','سعر مضلل'),('OTHER','سبب آخر')],max_length=20)),('details',models.CharField(blank=True,max_length=1000)),('status',models.CharField(choices=[('OPEN','مفتوح'),('REVIEWED','تمت المراجعة'),('DISMISSED','مغلق')],default='OPEN',max_length=12)),('created_at',models.DateTimeField(auto_now_add=True)),('property',models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,related_name='reports',to='properties.property')),('reporter',models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,to=settings.AUTH_USER_MODEL))], options={'constraints':[models.UniqueConstraint(fields=('property','reporter'),name='unique_property_reporter')]}),
        migrations.CreateModel(name='SavedSearch', fields=[('id',models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name='ID')),('name',models.CharField(blank=True,max_length=100)),('filters',models.JSONField(default=dict)),('is_active',models.BooleanField(default=True)),('created_at',models.DateTimeField(auto_now_add=True)),('user',models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,related_name='saved_searches',to=settings.AUTH_USER_MODEL))]),
        migrations.CreateModel(name='UserNotification', fields=[('id',models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name='ID')),('title',models.CharField(max_length=180)),('body',models.CharField(blank=True,max_length=500)),('url',models.CharField(blank=True,max_length=300)),('is_read',models.BooleanField(db_index=True,default=False)),('created_at',models.DateTimeField(auto_now_add=True)),('user',models.ForeignKey(on_delete=django.db.models.deletion.CASCADE,related_name='notifications',to=settings.AUTH_USER_MODEL))], options={'ordering':['-created_at']}),
    ]
