import React, { useState } from 'react';
import axios from 'axios';
import { API_BASE, tokenManager } from './apiConfig';

const Login = ({ onLoginSuccess, darkMode, switchToRegister }) => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const resetParams = new URLSearchParams(window.location.search);
  const resetUid = resetParams.get('reset_uid');
  const resetToken = resetParams.get('reset_token');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setMessage('');
    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE}/api/users/login/`, {
        email: formData.email.trim(),
        password: formData.password,
      });
      tokenManager.setTokens({ access: response.data.access, refresh: response.data.refresh });
      onLoginSuccess?.(response.data.access, response.data);
    } catch (error) {
      const serverMessage = error.response?.data?.detail;
      setMessage(serverMessage || 'تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault(); setMessage('');
    try {
      if (resetUid && resetToken) {
        if (resetPassword !== resetConfirm) { setMessage('كلمتا المرور غير متطابقتين.'); return; }
        const response = await axios.post(`${API_BASE}/api/users/password-reset/confirm/`, {uid:resetUid, token:resetToken, password:resetPassword});
        setMessage(response.data.detail); window.history.replaceState({}, '', window.location.pathname); setResetMode(false);
      } else {
        const response = await axios.post(`${API_BASE}/api/users/password-reset/`, {email:formData.email.trim()}); setMessage(response.data.detail);
      }
    } catch (error) { setMessage(error.response?.data?.detail || 'تعذر إكمال استعادة كلمة المرور.'); }
  };

  return (
    <main className={`auth-form-card ${darkMode ? 'dark-auth' : ''}`}>
      <div className="auth-form-heading">
        <h2>{resetUid && resetToken ? 'تعيين كلمة مرور جديدة' : resetMode ? 'استعادة كلمة المرور' : 'مرحباً بعودتك'}</h2>
        <p>{resetUid && resetToken ? 'اختر كلمة مرور قوية لحسابك.' : resetMode ? 'سنرسل تعليمات الاستعادة إلى بريدك إذا كان مسجلاً.' : 'سجّل دخولك لمراسلة المعلنين وإدارة إعلاناتك.'}</p>
      </div>
      {message && <div className="auth-message error" role="alert">{message}</div>}
      {(resetMode || (resetUid && resetToken)) ? <form onSubmit={handleReset}>
        {!(resetUid && resetToken) ? <label className="auth-field"><span>البريد الإلكتروني</span><input type="email" required value={formData.email} onChange={event=>setFormData({...formData,email:event.target.value})}/></label> : <>
          <label className="auth-field"><span>كلمة المرور الجديدة</span><input type="password" minLength="8" required value={resetPassword} onChange={event=>setResetPassword(event.target.value)}/></label>
          <label className="auth-field"><span>تأكيد كلمة المرور</span><input type="password" minLength="8" required value={resetConfirm} onChange={event=>setResetConfirm(event.target.value)}/></label>
        </>}<button type="submit" className="auth-submit">{resetUid ? 'حفظ كلمة المرور' : 'إرسال تعليمات الاستعادة'}</button>
      </form> : <form onSubmit={handleSubmit}>
        <label className="auth-field">
          <span>البريد الإلكتروني</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={formData.email}
            onChange={(event) => setFormData((current) => ({ ...current, email: event.target.value }))}
            required
          />
        </label>
        <label className="auth-field password-field">
          <span>كلمة المرور</span>
          <div>
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder="أدخل كلمة المرور"
              value={formData.password}
              onChange={(event) => setFormData((current) => ({ ...current, password: event.target.value }))}
              required
            />
            <button type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'إخفاء' : 'إظهار'}</button>
          </div>
        </label>
        <button type="submit" className="auth-submit" disabled={loading}>{loading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول'}</button>
      </form>}
      <p className="auth-switch">{!resetMode && !resetUid && <button type="button" onClick={()=>setResetMode(true)}>نسيت كلمة المرور؟</button>} {(resetMode || resetUid) && <button type="button" onClick={()=>{setResetMode(false);window.history.replaceState({},'',window.location.pathname)}}>العودة لتسجيل الدخول</button>} {!resetMode && !resetUid && <> · ليس لديك حساب؟ <button type="button" onClick={switchToRegister}>أنشئ حساباً جديداً</button></>}</p>
    </main>
  );
};

export default Login;
