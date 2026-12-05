import React, { useCallback, useEffect, useState } from 'react';
import Login from './Login';
import Register from './Register';
import Dashboard from './Dashboard';
import MyProperties from './MyProperties';
import Profile from './Profile';
import Messenger from './Messenger';
import Navbar from './Navbar';
import TrustCenter from './TrustCenter';
import { api, tokenManager, refreshAccessToken } from './apiConfig';

function App() {
  const [token, setToken] = useState(() => tokenManager.getAccess() || '');
  const [isAuthChecking, setIsAuthChecking] = useState(() => Boolean(tokenManager.getRefresh()));
  const [authMode, setAuthMode] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [username, setUsername] = useState(localStorage.getItem('username') || '');
  const [firstName, setFirstName] = useState(localStorage.getItem('firstName') || '');
  const [profileImage, setProfileImage] = useState(localStorage.getItem('profileImage') || '');
  const [unreadCount, setUnreadCount] = useState(0);
  const [properties, setProperties] = useState([]);
  const [hasMoreProperties, setHasMoreProperties] = useState(false);
  const [darkMode, setDarkMode] = useState(localStorage.getItem('darkMode') === 'true');
  const [currentView, setCurrentView] = useState('dashboard');
  const [selectedChatUser, setSelectedChatUser] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('reset_uid') && params.get('reset_token')) setAuthMode('login');
  }, []);

  useEffect(() => {
    localStorage.setItem('darkMode', String(darkMode));
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const handleLogout = useCallback(() => {
    tokenManager.clear();
    ['username', 'firstName', 'profileImage'].forEach((key) => localStorage.removeItem(key));
    setToken('');
    setCurrentUserId(null);
    setUsername('');
    setFirstName('');
    setProfileImage('');
    setUnreadCount(0);
    setSelectedChatUser(null);
    setCurrentView('dashboard');
    setAuthMode(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    const restoreSession = async () => {
      try {
        if (!tokenManager.getAccess() && tokenManager.getRefresh()) {
          const newAccess = await refreshAccessToken();
          if (mounted) setToken(newAccess);
        }
      } catch {
        if (mounted) handleLogout();
      } finally {
        if (mounted) setIsAuthChecking(false);
      }
    };
    restoreSession();

    const onTokenRefreshed = (event) => {
      if (event.detail) setToken(event.detail);
    };
    const onForceLogout = () => handleLogout();
    window.addEventListener('akarhub:token-refreshed', onTokenRefreshed);
    window.addEventListener('akarhub:logout', onForceLogout);
    return () => {
      mounted = false;
      window.removeEventListener('akarhub:token-refreshed', onTokenRefreshed);
      window.removeEventListener('akarhub:logout', onForceLogout);
    };
  }, [handleLogout]);

  const fetchProperties = useCallback(async () => {
    try {
      const response = await api.get('/api/properties/?page=1&page_size=12');
      const data = response.data;
      const list = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
      setProperties(list);
      setHasMoreProperties(Boolean(data?.next));
    } catch (error) {
      console.error('تعذر تحميل العقارات:', error.response?.data || error);
    }
  }, []);

  const fetchUnreadCount = useCallback(async () => {
    if (!token) {
      setUnreadCount(0);
      return;
    }
    try {
      const response = await api.get('/api/messages/unread-count/');
      setUnreadCount(response.data?.unread_count ?? 0);
    } catch (error) {
      console.error('تعذر تحميل عدد الرسائل غير المقروءة:', error.response?.data || error);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthChecking) return;
    fetchProperties();
  }, [isAuthChecking, fetchProperties]);

  useEffect(() => {
    if (!token) {
      setCurrentUserId(null);
      setUnreadCount(0);
      return;
    }

    let cancelled = false;
    const loadAccountData = async () => {
      try {
        const [profileResponse, unreadResponse] = await Promise.all([
          api.get('/api/users/profile/'),
          api.get('/api/messages/unread-count/'),
        ]);
        if (cancelled) return;
        const profile = profileResponse.data || {};
        if (profile.id !== undefined && profile.id !== null) setCurrentUserId(Number(profile.id));
        const name = profile.username || username;
        const givenName = profile.first_name || '';
        const image = profile.profile_image || '';
        setUsername(name);
        setFirstName(givenName);
        setProfileImage(image);
        if (name) localStorage.setItem('username', name);
        localStorage.setItem('firstName', givenName);
        if (image) localStorage.setItem('profileImage', image);
        else localStorage.removeItem('profileImage');
        setUnreadCount(unreadResponse.data?.unread_count ?? 0);
      } catch (error) {
        if (!cancelled) console.error('تعذر تحميل بيانات الحساب:', error.response?.data || error);
      }
    };
    loadAccountData();
    const interval = window.setInterval(fetchUnreadCount, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [token, fetchUnreadCount]); // username is a fallback only

  const handleLoginSuccess = (accessToken, user) => {
    setToken(accessToken);
    setUsername(user?.username || user?.email || '');
    if (user?.username || user?.email) localStorage.setItem('username', user.username || user.email);
    setAuthMode(null);
    setCurrentView('dashboard');
    fetchProperties();
  };

  const handleContactOwner = (ownerInfo) => {
    if (!token) {
      setAuthMode('login');
      return;
    }
    setSelectedChatUser(ownerInfo);
    setCurrentView('messenger');
  };

  const handlePropertyUpdated = useCallback((updatedProperty) => {
    if (!updatedProperty?.id) return;
    setProperties((previous) => previous.map((item) =>
      item?.id === updatedProperty.id ? { ...item, ...updatedProperty } : item,
    ));
  }, []);

  const handlePropertyDeleted = useCallback((deletedId) => {
    setProperties((previous) => previous.filter((item) => item?.id !== deletedId));
  }, []);

  if (isAuthChecking) {
    return (
      <div className="app-loading" dir="rtl">
        <div className="brand-mark brand-mark-large">ع</div>
        <p>نجهّز مساحتك العقارية...</p>
      </div>
    );
  }

  return (
    <div className={`app-shell ${darkMode ? 'theme-dark' : ''}`} dir="rtl">
      <Navbar
        username={username}
        firstName={firstName}
        profileImage={profileImage}
        unreadCount={unreadCount}
        onLogout={handleLogout}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        setCurrentView={setCurrentView}
        currentView={currentView}
        token={token}
        onAuthOpen={setAuthMode}
      />

      <main className="app-main">
        {currentView === 'dashboard' && <TrustCenter authenticated={Boolean(token)} />}
        {currentView === 'dashboard' && (
          <Dashboard
            properties={properties}
            hasInitialMorePages={hasMoreProperties}
            darkMode={darkMode}
            currentUserId={currentUserId}
            isAuthenticated={Boolean(token)}
            onAuthRequired={() => setAuthMode('login')}
            onContactOwner={handleContactOwner}
            onPropertyCreated={(createdProperty) => {
              setProperties((previous) => [
                createdProperty,
                ...previous.filter((item) => item?.id !== createdProperty?.id),
              ]);
            }}
            onPropertyUpdated={handlePropertyUpdated}
            onPropertyDeleted={handlePropertyDeleted}
          />
        )}

        {currentView === 'my-properties' && token && (
          <MyProperties
            properties={properties}
            darkMode={darkMode}
            currentUserId={currentUserId}
            onBackToDashboard={() => setCurrentView('dashboard')}
            onPropertyUpdated={handlePropertyUpdated}
            onPropertyDeleted={handlePropertyDeleted}
          />
        )}

        {currentView === 'profile' && token && (
          <Profile
            darkMode={darkMode}
            token={token}
            username={username}
            onUpdateProfileSuccess={(updatedData) => {
              if (updatedData.first_name !== undefined) {
                setFirstName(updatedData.first_name);
                localStorage.setItem('firstName', updatedData.first_name);
              }
              if (updatedData.profile_image !== undefined) {
                setProfileImage(updatedData.profile_image || '');
                if (updatedData.profile_image) localStorage.setItem('profileImage', updatedData.profile_image);
                else localStorage.removeItem('profileImage');
              }
            }}
          />
        )}

        {currentView === 'messenger' && token && (
          <Messenger
            token={token}
            darkMode={darkMode}
            setCurrentView={setCurrentView}
            initialRecipient={selectedChatUser}
            onMessagesRead={fetchUnreadCount}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <span>© {new Date().getFullYear()} عقارهب · AkarHub</span>
          <span>منصة تجمع فرص العقارات في سوريا بمكان واحد</span>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>العودة للأعلى ↑</button>
        </div>
      </footer>

      {authMode && (
        <div className="auth-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAuthMode(null);
        }}>
          <section className="auth-dialog" role="dialog" aria-modal="true" aria-label="تسجيل الدخول">
            <button className="auth-close" type="button" onClick={() => setAuthMode(null)} aria-label="إغلاق">×</button>
            <div className="auth-brand">
              <div className="brand-mark">ع</div>
              <div><strong>أهلاً بك في عقارهب</strong><span>ابدأ رحلتك العقارية بخطوة واحدة</span></div>
            </div>
            {authMode === 'login' ? (
              <Login
                onLoginSuccess={handleLoginSuccess}
                darkMode={darkMode}
                switchToRegister={() => setAuthMode('register')}
              />
            ) : (
              <Register
                darkMode={darkMode}
                switchToLogin={() => setAuthMode('login')}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
