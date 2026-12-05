from django.db import migrations, models
import django.core.validators
import django.utils.timezone


class Migration(migrations.Migration):
    dependencies = [
        ('properties', '0007_property_area_sqm'),
    ]

    operations = [
        migrations.AddField(
            model_name='property',
            name='property_type',
            field=models.CharField(
                choices=[('شقة', 'شقة'), ('منزل', 'منزل'), ('فيلا', 'فيلا'), ('أرض', 'أرض'), ('محل تجاري', 'محل تجاري'), ('مكتب', 'مكتب'), ('مزرعة', 'مزرعة'), ('مستودع', 'مستودع'), ('أخرى', 'أخرى')],
                default='شقة', max_length=30,
            ),
        ),
        migrations.AddField(
            model_name='property', name='city',
            field=models.CharField(blank=True, default='', max_length=100),
        ),
        migrations.AddField(
            model_name='property', name='neighborhood',
            field=models.CharField(blank=True, default='', max_length=120),
        ),
        migrations.AddField(
            model_name='property', name='currency',
            field=models.CharField(choices=[('USD', 'دولار أمريكي'), ('SYP', 'ليرة سورية')], default='USD', max_length=4),
        ),
        migrations.AddField(
            model_name='property', name='is_negotiable',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='property', name='bedrooms',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='property', name='bathrooms',
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='property', name='floor_number',
            field=models.CharField(blank=True, default='', max_length=20),
        ),
        migrations.AddField(
            model_name='property', name='furnishing',
            field=models.CharField(blank=True, choices=[('غير مفروش', 'غير مفروش'), ('مفروش', 'مفروش'), ('نصف مفروش', 'نصف مفروش')], default='', max_length=20),
        ),
        migrations.AddField(
            model_name='property', name='is_active',
            field=models.BooleanField(db_index=True, default=True),
        ),
        migrations.AddField(
            model_name='property', name='updated_at',
            field=models.DateTimeField(auto_now=True, default=django.utils.timezone.now),
            preserve_default=False,
        ),
        migrations.AlterField(
            model_name='property', name='price',
            field=models.DecimalField(decimal_places=2, max_digits=18, validators=[django.core.validators.MinValueValidator(0)]),
        ),
        migrations.AlterField(
            model_name='property', name='area_sqm',
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True, validators=[django.core.validators.MinValueValidator(0)]),
        ),
        migrations.AddIndex(
            model_name='property',
            index=models.Index(fields=['listing_type', 'governorate'], name='prop_list_gov_idx'),
        ),
        migrations.AddIndex(
            model_name='property',
            index=models.Index(fields=['property_type', 'city'], name='prop_type_city_idx'),
        ),
        migrations.AddIndex(
            model_name='property',
            index=models.Index(fields=['price'], name='prop_price_idx'),
        ),
        migrations.AddIndex(
            model_name='property',
            index=models.Index(fields=['created_at'], name='prop_created_idx'),
        ),
    ]
