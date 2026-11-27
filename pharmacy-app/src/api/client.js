import axios from 'axios';
import { storage } from '../utils/storage.js';

/** Separate storage key from the customer/rider apps: each app has its own session. */
export const TOKEN_KEY = 'medirush.pharmacy.token';
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

export const http = axios.create({ baseURL: API_URL, timeout: 15000 });

http.interceptors.request.use((config) => {
  const token = storage.get(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const listeners = { unauthorized: new Set(), accountBlocked: new Set() };
export const onUnauthorized = (fn) => {
  listeners.unauthorized.add(fn);
  return () => listeners.unauthorized.delete(fn);
};
/** Fired when an operational call is refused because the account isn't approved any more. */
export const onAccountBlocked = (fn) => {
  listeners.accountBlocked.add(fn);
  return () => listeners.accountBlocked.delete(fn);
};

http.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const code = err.response?.data?.error?.code;
    const isAuthCall = err.config?.url?.startsWith('/auth/');
    if (status === 401 && !isAuthCall && storage.get(TOKEN_KEY)) listeners.unauthorized.forEach((fn) => fn());
    if (status === 403 && code?.startsWith('ACCOUNT_')) listeners.accountBlocked.forEach((fn) => fn(code));
    return Promise.reject(err);
  }
);

export const unwrap = (promise) => promise.then((res) => res.data.data);

export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.error?.message) return err.response.data.error.message;
  if (err?.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (err?.request && !err.response) return 'Cannot reach MediRush. Check your connection.';
  return fallback;
}

export const errorCode = (err) => err?.response?.data?.error?.code;

export function fieldErrors(err) {
  const details = err?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.filter((d) => d.field).map((d) => [d.field, d.message]));
}
