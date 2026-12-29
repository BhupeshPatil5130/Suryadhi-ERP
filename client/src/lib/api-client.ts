/**
 * Consolidated Axios API client.
 * Single source of truth for HTTP configuration, auth token injection,
 * and automatic token refresh on 401 responses.
 */
import axios from 'axios';
import { getActiveVertical } from '@/lib/brand';

const rawApiUrl = (import.meta as any).env?.VITE_API_URL;
export const API_BASE_URL = rawApiUrl
  ? `${rawApiUrl.replace(/\/+$/, '')}/api`
  : '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'));
  return match ? decodeURIComponent(match[3]) : null;
}

// ─── Request Interceptor: Attach CSRF & Context Headers (HTTP-only cookies carry JWT) ──
apiClient.interceptors.request.use((config) => {
  const csrfToken = localStorage.getItem('csrfToken') || getCookie('csrfToken') || getCookie('XSRF-TOKEN');
  if (csrfToken) {
    config.headers['x-csrf-token'] = csrfToken;
    config.headers['X-CSRF-Token'] = csrfToken;
    config.headers['x-xsrf-token'] = csrfToken;
    config.headers['X-XSRF-Token'] = csrfToken;
  }

  const academicYearId = localStorage.getItem('academicYearId');
  if (academicYearId) {
    config.headers['X-Academic-Year-Id'] = academicYearId;
  }

  const brand = getActiveVertical();
  if (brand?.code) {
    config.headers['X-Brand-Code'] = brand.code;
  }

  return config;
});

// ─── Response Interceptor: Auto-refresh on 401 ─────────────
let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: any) => void; reject: (e: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do NOT trigger auto-refresh if this was an auth endpoint or already retried
    const isAuthEndpoint = originalRequest?.url?.includes('/auth/login') ||
                           originalRequest?.url?.includes('/auth/signup') ||
                           originalRequest?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => apiClient(originalRequest));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        if (data.success) {
          if (data.data?.csrfToken) {
            localStorage.setItem('csrfToken', data.data.csrfToken);
          }
          processQueue(null, 'cookie');
          return apiClient(originalRequest);
        }
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('csrfToken');
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
