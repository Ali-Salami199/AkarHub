from django.conf import settings
from django.core import signing
from django.core.mail import send_mail
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Property, PropertyReport, SavedSearch, UserNotification

class ReportCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, pk):
        prop = get_object_or_404(Property, pk=pk, is_active=True, moderation_status='APPROVED')
        if prop.owner_id == request.user.id:
            return Response({'detail':'لا يمكنك الإبلاغ عن إعلانك.'}, status=400)
        reason = request.data.get('reason', 'OTHER')
        if reason not in dict(PropertyReport.REASONS):
            return Response({'detail':'سبب البلاغ غير صالح.'}, status=400)
        report, created = PropertyReport.objects.get_or_create(property=prop, reporter=request.user, defaults={'reason':reason,'details':str(request.data.get('details',''))[:1000]})
        if not created:
            return Response({'detail':'سبق أن أرسلت بلاغاً عن هذا العقار.'}, status=409)
        return Response({'detail':'تم استلام البلاغ وسيقوم فريقنا بمراجعته.'}, status=201)

class SavedSearchView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        return Response(list(request.user.saved_searches.values('id','name','filters','is_active','created_at')))
    def post(self, request):
        filters = request.data.get('filters', {})
        if not isinstance(filters, dict) or len(filters) > 20:
            return Response({'detail':'بيانات البحث غير صالحة.'}, status=400)
        item = SavedSearch.objects.create(user=request.user, name=str(request.data.get('name','بحث محفوظ'))[:100], filters=filters)
        return Response({'id':item.id,'name':item.name,'filters':item.filters}, status=201)
    def delete(self, request, pk=None):
        get_object_or_404(SavedSearch, pk=pk, user=request.user).delete()
        return Response(status=204)

class NotificationListView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        qs = request.user.notifications.all()[:50]
        return Response({'unread_count':request.user.notifications.filter(is_read=False).count(), 'results':[{'id':n.id,'title':n.title,'body':n.body,'url':n.url,'is_read':n.is_read,'created_at':n.created_at} for n in qs]})
    def post(self, request, pk):
        n = get_object_or_404(UserNotification, pk=pk, user=request.user)
        n.is_read = True; n.save(update_fields=['is_read'])
        return Response({'ok':True})

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def email_verification_request(request):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    email = str(request.data.get('email','')).strip().lower()
    user = User.objects.filter(email__iexact=email).first()
    if user:
        token = signing.dumps({'uid':user.pk,'email':user.email}, salt='akarhub-email-verify')
        link = f"{request.build_absolute_uri('/api/users/verify-email/')}?token={token}"
        send_mail('تأكيد البريد الإلكتروني - عقارهب', f'لتأكيد بريدك افتح الرابط التالي:\n{link}', settings.DEFAULT_FROM_EMAIL if hasattr(settings,'DEFAULT_FROM_EMAIL') else None, [user.email], fail_silently=False)
    return Response({'detail':'إذا كان البريد مسجلاً، فسيصلك رابط التأكيد.'})

@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def email_verification_confirm(request):
    from django.contrib.auth import get_user_model
    try:
        payload = signing.loads(request.query_params.get('token',''), salt='akarhub-email-verify', max_age=60*60*24)
        user = get_user_model().objects.get(pk=payload['uid'], email=payload['email'])
    except Exception:
        return Response({'detail':'رابط التأكيد غير صالح أو منتهي.'}, status=400)
    user.email_verified = True; user.is_verified = bool(user.phone_verified); user.save(update_fields=['email_verified','is_verified'])
    return Response({'detail':'تم تأكيد البريد الإلكتروني بنجاح.'})

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def password_reset_request(request):
    from django.contrib.auth import get_user_model
    from django.contrib.auth.tokens import default_token_generator
    from django.utils.encoding import force_bytes
    from django.utils.http import urlsafe_base64_encode
    User = get_user_model()
    email = str(request.data.get('email','')).strip().lower()
    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if user:
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        # Frontend can read uid/token from this link and submit them to reset-confirm.
        link = f"{settings.FRONTEND_URL}/?reset_uid={uid}&reset_token={token}"
        send_mail('استعادة كلمة المرور - عقارهب', f'لاستعادة كلمة المرور افتح الرابط التالي:\n{link}', settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=False)
    return Response({'detail':'إذا كان البريد مسجلاً، فستصلك تعليمات الاستعادة.'})

@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def password_reset_confirm(request):
    from django.contrib.auth import get_user_model
    from django.contrib.auth.tokens import default_token_generator
    from django.utils.http import urlsafe_base64_decode
    from django.contrib.auth.password_validation import validate_password
    from django.core.exceptions import ValidationError
    try:
        uid = urlsafe_base64_decode(request.data.get('uid','')).decode()
        user = get_user_model().objects.get(pk=uid, is_active=True)
        token = request.data.get('token','')
        if not default_token_generator.check_token(user, token):
            raise ValueError('token')
        password = request.data.get('password','')
        validate_password(password, user)
        user.set_password(password); user.save(update_fields=['password'])
    except (ValueError, TypeError, UnicodeDecodeError, get_user_model().DoesNotExist, ValidationError):
        return Response({'detail':'رابط الاستعادة أو كلمة المرور غير صالح.'}, status=400)
    return Response({'detail':'تم تغيير كلمة المرور بنجاح.'})

@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def phone_verification_send(request):
    import os, requests
    sid, token, service = (os.environ.get(k,'') for k in ('TWILIO_ACCOUNT_SID','TWILIO_AUTH_TOKEN','TWILIO_VERIFY_SERVICE_SID'))
    phone = str(request.data.get('phone_number') or request.user.phone_number or '').strip()
    if not (sid and token and service):
        return Response({'detail':'توثيق الهاتف يحتاج إعداد خدمة SMS (Twilio Verify) في إعدادات الخادم.'}, status=503)
    if not phone.startswith('+') or len(phone) < 9:
        return Response({'detail':'أدخل رقم الهاتف بالصيغة الدولية، مثال +963...'}, status=400)
    try:
        response = requests.post(f'https://verify.twilio.com/v2/Services/{service}/Verifications', auth=(sid,token), data={'To':phone,'Channel':'sms'}, timeout=12)
        response.raise_for_status()
    except requests.RequestException:
        return Response({'detail':'تعذر إرسال رمز التحقق. تحقق من إعدادات خدمة الرسائل.'}, status=502)
    request.user.phone_number = phone; request.user.save(update_fields=['phone_number'])
    return Response({'detail':'تم إرسال رمز التحقق إلى هاتفك.'})

@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def phone_verification_check(request):
    import os, requests
    sid, token, service = (os.environ.get(k,'') for k in ('TWILIO_ACCOUNT_SID','TWILIO_AUTH_TOKEN','TWILIO_VERIFY_SERVICE_SID'))
    if not (sid and token and service):
        return Response({'detail':'خدمة توثيق الهاتف غير مهيأة على الخادم.'}, status=503)
    code = str(request.data.get('code','')).strip()
    try:
        response = requests.post(f'https://verify.twilio.com/v2/Services/{service}/VerificationCheck', auth=(sid,token), data={'To':request.user.phone_number,'Code':code}, timeout=12)
        response.raise_for_status(); result = response.json()
    except requests.RequestException:
        return Response({'detail':'تعذر التحقق من الرمز.'}, status=502)
    if result.get('status') != 'approved':
        return Response({'detail':'رمز التحقق غير صحيح أو منتهي.'}, status=400)
    request.user.phone_verified = True; request.user.is_verified = bool(request.user.email_verified); request.user.save(update_fields=['phone_verified','is_verified'])
    return Response({'detail':'تم توثيق رقم الهاتف بنجاح.'})

from django.http import HttpResponse
@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def property_sitemap(request):
    from django.utils.html import escape
    base = request.build_absolute_uri('/').rstrip('/')
    entries = []
    for prop in Property.objects.filter(is_active=True, moderation_status='APPROVED').only('id','updated_at'):
        entries.append(f'<url><loc>{escape(base)}/property/{prop.id}</loc><lastmod>{prop.updated_at.date().isoformat()}</lastmod></url>')
    xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(entries) + '</urlset>'
    return HttpResponse(xml, content_type='application/xml; charset=utf-8')
