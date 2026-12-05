import React, { useEffect, useState } from 'react';
import { api } from './apiConfig';

export default function TrustCenter({ authenticated }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [notice, setNotice] = useState('');
  const [savedName, setSavedName] = useState('بحثي المحفوظ');
  const load = async () => { try { const r = await api.get('/api/properties/notifications/'); setItems(r.data.results || []); } catch { /* signed-out or offline */ } };
  useEffect(() => { if (!authenticated) return; load(); const timer = setInterval(load, 45000); return () => clearInterval(timer); }, [authenticated]);
  if (!authenticated) return null;
  const verifyEmail = async (e) => { e.preventDefault(); try { const r = await api.post('/api/users/verify-email/request/', {email}); setNotice(r.data.detail); } catch { setNotice('تعذر إرسال رابط التأكيد حالياً.'); } };
  const sendPhoneCode = async () => { try { const r=await api.post('/api/users/verify-phone/send/',{phone_number:phone}); setNotice(r.data.detail); } catch(e) { setNotice(e.response?.data?.detail || 'تعذر إرسال رمز الهاتف.'); } };
  const confirmPhone = async () => { try { const r=await api.post('/api/users/verify-phone/check/',{code:otp}); setNotice(r.data.detail); } catch(e) { setNotice(e.response?.data?.detail || 'رمز التحقق غير صحيح.'); } };
  const saveSearch = async () => { try { const params = new URLSearchParams(window.location.search); const filters = Object.fromEntries(params.entries()); await api.post('/api/properties/saved-searches/', {name:savedName, filters}); setNotice('تم حفظ البحث، وسنرسل تنبيهاً عند ظهور عقارات مطابقة.'); } catch { setNotice('تعذر حفظ البحث. حاول مجدداً.'); } };
  const markRead = async (id) => { try { await api.post(`/api/properties/notifications/${id}/read/`); load(); } catch { /* ignore */ } };
  return <section className="trust-center" aria-label="مركز التنبيهات والتوثيق">
    <div className="trust-topline"><div><strong>مركز حسابك</strong><small>إعدادات بسيطة لزيادة أمان حسابك ومتابعة الفرص</small></div><button onClick={()=>setOpen(!open)}>{open ? 'إخفاء' : `التنبيهات ${items.filter(x=>!x.is_read).length ? `(${items.filter(x=>!x.is_read).length})` : ''}`}</button></div>
    {open && <div className="trust-content">
      <div className="trust-card"><h3>تأكيد البريد الإلكتروني</h3><form onSubmit={verifyEmail}><input type="email" required placeholder="بريدك الإلكتروني" value={email} onChange={e=>setEmail(e.target.value)}/><button type="submit">إرسال رابط التأكيد</button></form></div>
      <div className="trust-card"><h3>تأكيد رقم الهاتف</h3><div className="trust-phone-row"><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+963..." aria-label="رقم الهاتف"/><button onClick={sendPhoneCode}>إرسال الرمز</button></div><div className="trust-phone-row"><input value={otp} onChange={e=>setOtp(e.target.value)} placeholder="رمز SMS" aria-label="رمز التحقق"/><button onClick={confirmPhone}>تأكيد الهاتف</button></div></div>
      <div className="trust-card"><h3>احفظ بحثك</h3><input value={savedName} onChange={e=>setSavedName(e.target.value)} aria-label="اسم البحث"/><button onClick={saveSearch}>حفظ البحث الحالي</button></div>
      <div className="trust-card trust-notices"><h3>آخر التنبيهات</h3>{items.length ? items.slice(0,6).map(n=><button className={`trust-notice ${n.is_read?'read':''}`} key={n.id} onClick={()=>markRead(n.id)}><b>{n.title}</b><span>{n.body}</span><small>{n.is_read?'تمت القراءة':'اضغط لتحديده كمقروء'}</small></button>) : <p>لا توجد تنبيهات جديدة.</p>}</div>
      {notice && <p className="trust-feedback" role="status">{notice}</p>}
    </div>}
  </section>;
}
