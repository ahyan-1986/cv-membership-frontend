import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';

// In dev, leave empty so Vite proxy handles /api/* → backend (avoids CORS).
// In production, set VITE_API_BASE_URL to the full backend URL.
const BASE_URL = env.API_BASE_URL;

// ─── Token storage helpers ────────────────────────────────────────────────────
export const tokenStorage = {
  getToken: () => {
    const t = localStorage.getItem('llk_token');
    return t && t !== 'undefined' && t !== 'null' ? t : null;
  },
  getRefreshToken: () => {
    const t = localStorage.getItem('llk_refresh_token');
    return t && t !== 'undefined' && t !== 'null' ? t : null;
  },
  setTokens: (token: string, refreshToken: string) => {
    if (!token || !refreshToken) return;
    localStorage.setItem('llk_token', token);
    localStorage.setItem('llk_refresh_token', refreshToken);
  },
  clear: () => {
    localStorage.removeItem('llk_token');
    localStorage.removeItem('llk_refresh_token');
    localStorage.removeItem('llk_project_id');
    localStorage.removeItem('llk_default_project_id');
    localStorage.removeItem('llk_user');
  },
  getProjectId: () => localStorage.getItem('llk_project_id'),
  setProjectId: (id: string) => localStorage.setItem('llk_project_id', id),
  getDefaultProjectId: () => localStorage.getItem('llk_default_project_id'),
  setDefaultProjectId: (id: string) => localStorage.setItem('llk_default_project_id', id),
};

// ─── User cache (avoids verify-token calls on every page load) ────────────────
export const userStorage = {
  get: (): { email: string; appProjectList: string[] } | null => {
    try {
      const raw = localStorage.getItem('llk_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  set: (user: { email: string; appProjectList: string[] }) =>
    localStorage.setItem('llk_user', JSON.stringify(user)),
  clear: () => localStorage.removeItem('llk_user'),
};

// ─── Axios instance ───────────────────────────────────────────────────────────
export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor — attach JWT and cv-project-id
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const projectId = tokenStorage.getProjectId();
  if (projectId) {
    config.headers['cv-project-id'] = projectId;
  }
  return config;
});

// Response interceptor — handle 401 → refresh token → retry
let isRefreshing = false;
let pendingQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        tokenStorage.clear();
        // Only redirect if we had an active session (not from the login page itself)
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }

      isRefreshing = true;
      try {
        const { data } = await axios.get(
          `${BASE_URL}/api/auth/refresh-token/${refreshToken}`
        );
        const newToken = data?.data?.token ?? data?.token;
        const newRefresh = data?.data?.refreshToken ?? data?.refreshToken;
        tokenStorage.setTokens(newToken, newRefresh);
        pendingQueue.forEach((p) => p.resolve(newToken));
        pendingQueue = [];
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch {
        pendingQueue.forEach((p) => p.reject(error));
        pendingQueue = [];
        tokenStorage.clear();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
