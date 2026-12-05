import axios from 'axios';

const getApiBaseUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '');
  }
  if (typeof process !== 'undefined' && process.env?.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL.replace(/\/$/, '');
  }
  return 'http://127.0.0.1:8000';
};

export const API_BASE = getApiBaseUrl();

const REFRESH_KEY = 'akarhub_refresh_token';
let inMemoryAccessToken = null;

export const tokenManager = {
  getAccess: () => inMemoryAccessToken,
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setTokens: ({ access, refresh }) => {
    if (access) {
      inMemoryAccessToken = access;
      window.dispatchEvent(new CustomEvent('akarhub:token-refreshed', { detail: access }));
    }
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    inMemoryAccessToken = null;
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem('token'); // تنظيف المفتاح القديم إن وجد
  },
};

export const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 1. إرفاق Access Token تلقائياً مع كل طلب
api.interceptors.request.use(
  (config) => {
    const token = tokenManager.getAccess();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 2. تجديد التوكن تلقائياً عند 401 مع طابور للطلبات المتزامنة
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, newAccess = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(newAccess);
  });
  failedQueue = [];
};

export async function refreshAccessToken() {
  const refreshToken = tokenManager.getRefresh();
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  const res = await axios.post(
    `${API_BASE}/api/users/token/refresh/`,
    { refresh: refreshToken },
    { headers: { 'Content-Type': 'application/json' } }
  );

  const newAccess = res.data.access;
  const newRefresh = res.data.refresh || refreshToken;
  tokenManager.setTokens({ access: newAccess, refresh: newRefresh });
  return newAccess;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isAuthRoute =
      originalRequest?.url?.includes('/login') ||
      originalRequest?.url?.includes('/token/refresh');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newAccess = await refreshAccessToken();
        processQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        tokenManager.clear();
        window.dispatchEvent(new Event('akarhub:logout'));
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);