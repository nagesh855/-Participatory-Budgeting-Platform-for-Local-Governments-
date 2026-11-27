import axios from 'axios';
import { useAuthStore } from '@/store/authStore.js';

const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const baseURL = `${apiBase}/api/v1`;

export const axiosClient = axios.create({
  baseURL:"https://participatory-budgeting-platform-for.onrender.com",
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
});

let refreshPromise;

function normalizeApiError(error) {
  const response = error.response;
  const payload = response?.data;
  const normalized = new Error(payload?.message || error.message || 'An unexpected error occurred.');

  normalized.name = 'ApiError';
  normalized.status = response?.status;
  normalized.code = payload?.code;
  normalized.details = payload?.errors ?? payload?.details;
  return normalized;
}

axiosClient.interceptors.request.use((config) => {
  const accessToken = useAuthStore.getState().accessToken;

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const requestUrl = request?.url || '';
    const isAuthEndpoint = /\/auth\/(login|register|refresh-token|logout)$/.test(requestUrl);

    if (error.response?.status === 401 && request && !request._retry && !isAuthEndpoint) {
      request._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${baseURL}/auth/refresh-token`, {}, { withCredentials: true })
            .then((response) => {
              const accessToken = response.data?.data?.accessToken;

              if (!accessToken) {
                throw new Error('The refresh response did not include an access token.');
              }

              useAuthStore.getState().setAccessToken(accessToken);
              return accessToken;
            })
            .finally(() => {
              refreshPromise = undefined;
            });
        }

        const accessToken = await refreshPromise;
        request.headers = request.headers || {};
        request.headers.Authorization = `Bearer ${accessToken}`;
        return axiosClient(request);
      } catch (refreshError) {
        useAuthStore.getState().setSessionExpired(true);
        useAuthStore.getState().clearSession();
        return Promise.reject(normalizeApiError(refreshError));
      }
    }

    if (error.response?.status === 401 && !isAuthEndpoint) {
      useAuthStore.getState().setSessionExpired(true);
      useAuthStore.getState().clearSession();
    }

    return Promise.reject(normalizeApiError(error));
  }
);

export default axiosClient;
