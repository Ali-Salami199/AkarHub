import React, { useEffect, useRef, useState } from 'react';

const Navbar = ({
  username,
  firstName,
  profileImage,
  unreadCount = 0,
  onLogout,
  darkMode,
  setDarkMode,
  setCurrentView,
  currentView,
  token,
  onAuthOpen,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const displayName = firstName || username || 'حسابي';

  useEffect(() => {
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navigate = (view) => {
    setCurrentView?.(view);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <button type="button" className="brand-lockup" onClick={() => navigate('dashboard')} aria-label="العودة إلى الرئيسية">
          <span className="brand-mark">ع</span>
          <span className="brand-copy"><strong>عقارهب</strong><small>AKARHUB · العقار أوضح</small></span>
        </button>

        <nav className="desktop-nav" aria-label="التنقل الرئيسي">
          <button className={currentView === 'dashboard' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('dashboard')}>تصفّح العقارات</button>
          {token && <button className={currentView === 'my-properties' ? 'nav-link active' : 'nav-link'} onClick={() => navigate('my-properties')}>إعلاناتي</button>}
          <a className="nav-link nav-anchor" href="#how-it-works">كيف تعمل المنصة؟</a>
        </nav>

        <div className="header-actions">
          <button type="button" className="theme-toggle" onClick={() => setDarkMode?.(!darkMode)} title={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'} aria-label="تغيير المظهر">
            {darkMode ? '☀' : '☾'}
          </button>
          {token ? (
            <>
              <button type="button" className="message-shortcut" onClick={() => navigate('messenger')} aria-label="الرسائل">
                <span>✉</span>
                {unreadCount > 0 && <i>{unreadCount > 9 ? '9+' : unreadCount}</i>}
              </button>
              <div className="account-menu-wrap" ref={menuRef}>
                <button type="button" className="account-trigger" onClick={() => setMenuOpen((open) => !open)}>
                  <span className="avatar-small">
                    {profileImage ? <img src={profileImage} alt="" /> : displayName.slice(0, 1)}
                  </span>
                  <span className="account-name">{displayName}</span>
                  <span className="chevron">⌄</span>
                </button>
                {menuOpen && (
                  <div className="account-dropdown">
                    <button onClick={() => navigate('profile')}>الملف الشخصي</button>
                    <button onClick={() => navigate('my-properties')}>إدارة إعلاناتي</button>
                    <button onClick={() => navigate('messenger')}>الرسائل والمحادثات</button>
                    <button className="dropdown-danger" onClick={() => { setMenuOpen(false); onLogout?.(); }}>تسجيل الخروج</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <button type="button" className="login-link" onClick={() => onAuthOpen?.('login')}>تسجيل الدخول</button>
              <button type="button" className="header-cta" onClick={() => onAuthOpen?.('register')}>إنشاء حساب <span>↗</span></button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
