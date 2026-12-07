import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';

// Storage key constant
export const TOKEN_STORAGE_KEY = 'univora_auth_token';

/**
 * Pre-configured Axios instance for Univora Backend REST API.
 */
const api: AxiosInstance = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds timeout
});

/**
 * Request Interceptor: Automatically attaches the Bearer JWT token if the admin is logged in.
 */
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

/**
 * Response Interceptor: Catches 401 Unauthorized responses to clear expired tokens and redirect to login.
 */
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // Only redirect if currently inside an admin route and not already on the login page
      const currentPath = window.location.pathname;
      if (currentPath.startsWith('/admin') && currentPath !== '/admin/login') {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.location.href = '/admin/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

