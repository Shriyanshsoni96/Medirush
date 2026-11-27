import axios from 'axios';
import { storage } from '../utils/storage.js';

export const TOKEN_KEY = 'medirush.customer.token';
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

/** Single Axios instance for the whole app. Components never call axios directly. */
export const http = axios.create({ baseURL: API_URL, timeout: 15000 });

http.interceptors.request.use((config) => {
  const token = storage.get(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Listeners notified when the server says the session is no longer valid. */
const unauthorizedListeners = new Set();
export const onUnauthorized = (fn) => {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
};

http.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const isAuthCall = err.config?.url?.startsWith('/auth/');
    if (status === 401 && !isAuthCall && storage.get(TOKEN_KEY)) {
      unauthorizedListeners.forEach((fn) => fn());
    }
    return Promise.reject(err);
  }
);

/** Unwraps the { success, data } envelope. */
export const unwrap = (promise) => promise.then((res) => res.data.data);

/** Human-readable message from any API/network error. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.error?.message) return err.response.data.error.message;
  if (err?.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (err?.request && !err.response) return 'Cannot reach MediRush. Check your connection.';
  return fallback;
}

export const errorCode = (err) => err?.response?.data?.error?.code;

/** Field → message map for form validation errors (422). */
export function fieldErrors(err) {
  const details = err?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.filter((d) => d.field).map((d) => [d.field, d.message]));
}
