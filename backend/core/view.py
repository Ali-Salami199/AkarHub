from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.contrib.auth import get_user_model
from django.core.validators import validate_email
from django.core.exceptions import ValidationError as DjangoValidationError
from pathlib import Path
from PIL import Image, UnidentifiedImageError


MAX_PROFILE_IMAGE_SIZE = 5 * 1024 * 1024
ALLOWED_PROFILE_IMAGE_FORMATS = {'JPEG', 'PNG', 'WEBP'}
ALLOWED_PROFILE_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}


def _validate_profile_image(uploaded):
    if uploaded.size > MAX_PROFILE_IMAGE_SIZE:
        return 'يجب ألا يتجاوز حجم الصورة الشخصية 5 ميغابايت.'
    if Path(uploaded.name).suffix.lower() not in ALLOWED_PROFILE_IMAGE_EXTENSIONS:
        return 'الصيغ المدعومة للصورة الشخصية هي JPG وPNG وWEBP فقط.'
    try:
        with Image.open(uploaded) as image:
            if image.format not in ALLOWED_PROFILE_IMAGE_FORMATS:
                return 'ملف الصورة الشخصية غير صالح أو صيغته غير مدعومة.'
            image.verify()
    except (UnidentifiedImageError, OSError, ValueError):
        return 'ملف الصورة الشخصية غير صالح.'
    finally:
        uploaded.seek(0)
    return None


def _get_profile_image_url(request, user):
    img = getattr(user, 'profile_image', None)
    if img and getattr(img, 'url', None):
        return request.build_absolute_uri(img.url)
    return None


@api_view(['GET', 'PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def user_profile_view(request):
    user = request.user

    if request.method == 'GET':
        return Response({
            'id': user.id,
            'username': user.username,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'email': user.email,
            'phone_number': user.phone_number,
            'profile_image': _get_profile_image_url(request, user),
        })

    # Validate email before writing it: email is the sign-in identifier.
    if 'email' in request.data:
        new_email = str(request.data.get('email') or '').strip().lower()
        try:
            validate_email(new_email)
        except DjangoValidationError:
            return Response({'email': 'يرجى إدخال بريد إلكتروني صحيح.'}, status=status.HTTP_400_BAD_REQUEST)
        User = get_user_model()
        if User.objects.filter(email__iexact=new_email).exclude(pk=user.pk).exists():
            return Response({'email': 'هذا البريد الإلكتروني مستخدم بالفعل.'}, status=status.HTTP_400_BAD_REQUEST)
        user.email = new_email

    if 'first_name' in request.data:
        user.first_name = str(request.data.get('first_name') or '').strip()[:150]
    if 'last_name' in request.data:
        user.last_name = str(request.data.get('last_name') or '').strip()[:150]
    if 'phone_number' in request.data:
        phone = str(request.data.get('phone_number') or '').strip()
        if len(phone) > 20:
            return Response({'phone_number': 'يجب ألا يتجاوز رقم الهاتف 20 خانة.'}, status=status.HTTP_400_BAD_REQUEST)
        user.phone_number = phone

    old_profile_image = user.profile_image
    new_profile_image = request.FILES.get('profile_image')
    if new_profile_image:
        error = _validate_profile_image(new_profile_image)
        if error:
            return Response({'profile_image': error}, status=status.HTTP_400_BAD_REQUEST)
        user.profile_image = new_profile_image

    user.save()
    if new_profile_image and old_profile_image and old_profile_image.name != user.profile_image.name:
        old_profile_image.delete(save=False)

    return Response({
        'message': 'تم تحديث الملف الشخصي بنجاح.',
        'id': user.id,
        'username': user.username,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'email': user.email,
        'phone_number': user.phone_number,
        'profile_image': _get_profile_image_url(request, user),
    }, status=status.HTTP_200_OK)
