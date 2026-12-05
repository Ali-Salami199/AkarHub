import React, { useState } from 'react';
import { api } from './apiConfig';

const Register = ({ switchToLogin }) => {
  const [formData, setFormData] = useState({
    first_name: '', last_name: '', phone_number: '', email: '', password: '',
  });
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('error');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setMessage('');
    setLoading(true);
    try {
      await api.post('/api/users/register/', formData);
      setMessageType('success');
      setMessage('تم إنشاء حسابك بنجاح. يمكنك تسجيل الدخول الآن.');
      window.setTimeout(() => switchToLogin?.(), 1100);
    } catch (error) {
      const data = error.response?.data;
      const serverMessage = typeof data === 'string'
        ? data
        : Object.values(data || {}).flat().join(' ') || 'حدث خطأ أثناء إنشاء الحساب. تحقق من البيانات وحاول مجدداً.';
      setMessageType('error');
      setMessage(serverMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-form-card">
      <div className="auth-form-heading">
        <h2>أنشئ حسابك في عقارهب</h2>
        <p>حساب واحد لتصفح العروض ونشر عقاراتك والتواصل مع المعلنين.</p>
      </div>
      {message && <div className={`auth-message ${messageType}`} role="status">{message}</div>}
      <form onSubmit={handleSubmit}>
        <div className="auth-fields-two">
          <label className="auth-field"><span>الاسم الأول</span><input type="text" name="first_name" autoComplete="given-name" placeholder="الاسم الأول" value={formData.first_name} onChange={(event) => setFormData({ ...formData, first_name: event.target.value })} required /></label>
          <label className="auth-field"><span>اسم العائلة</span><input type="text" name="last_name" autoComplete="family-name" placeholder="اسم العائلة" value={formData.last_name} onChange={(event) => setFormData({ ...formData, last_name: event.target.value })} required /></label>
        </div>
        <label className="auth-field"><span>رقم الهاتف</span><input type="tel" name="phone_number" autoComplete="tel" placeholder="+963..." value={formData.phone_number} onChange={(event) => setFormData({ ...formData, phone_number: event.target.value })} required /></label>
        <label className="auth-field"><span>البريد الإلكتروني</span><input type="email" name="email" autoComplete="email" placeholder="name@example.com" value={formData.email} onChange={(event) => setFormData({ ...formData, email: event.target.value })} required /></label>
        <label className="auth-field password-field"><span>كلمة المرور</span><div><input type={showPassword ? 'text' : 'password'} name="password" autoComplete="new-password" minLength="8" placeholder="8 أحرف على الأقل" value={formData.password} onChange={(event) => setFormData({ ...formData, password: event.target.value })} required /><button type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'إخفاء' : 'إظهار'}</button></div></label>
        <button type="submit" className="auth-submit" disabled={loading}>{loading ? 'جارٍ إنشاء الحساب...' : 'إنشاء الحساب'}</button>
      </form>
      <p className="auth-switch">لديك حساب بالفعل؟ <button type="button" onClick={switchToLogin}>سجّل الدخول</button></p>
    </main>
  );
};

export default Register;
