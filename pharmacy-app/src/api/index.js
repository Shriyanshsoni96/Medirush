import { http, unwrap } from './client.js';

/** Every pharmacy-app backend call. Pages and hooks import from here only. */

export const authApi = {
  login: (body) => unwrap(http.post('/auth/pharmacy/login', body)),
  register: (body) => unwrap(http.post('/auth/pharmacy/register', body)),
  me: () => unwrap(http.get('/auth/me')),
};

export const pharmacyApi = {
  me: () => unwrap(http.get('/pharmacy/me')),
  update: (body) => unwrap(http.patch('/pharmacy/me', body)),
  setAvailability: (isOnline) => unwrap(http.patch('/pharmacy/me/availability', { isOnline })),
};

export const offerApi = {
  list: () => unwrap(http.get('/pharmacy/offers')),
  accept: (id) => unwrap(http.post(`/pharmacy/offers/${id}/accept`)),
  reject: (id) => unwrap(http.post(`/pharmacy/offers/${id}/reject`)),
};

export const orderApi = {
  list: (params) => unwrap(http.get('/pharmacy/orders', { params })),
  get: (id) => unwrap(http.get(`/pharmacy/orders/${id}`)),
  advance: (id, status) => unwrap(http.patch(`/pharmacy/orders/${id}/status`, { status })),
  confirmReturn: (id) => unwrap(http.post(`/pharmacy/orders/${id}/confirm-return`)),
};

export const inventoryApi = {
  list: (params) => unwrap(http.get('/pharmacy/inventory', { params })),
  catalog: (params) => unwrap(http.get('/pharmacy/catalog', { params })),
  add: (body) => unwrap(http.post('/pharmacy/inventory', body)),
  update: (id, body) => unwrap(http.patch(`/pharmacy/inventory/${id}`, body)),
};

export const statsApi = {
  summary: (params) => unwrap(http.get('/pharmacy/stats/summary', { params })),
};

export const notificationApi = {
  list: (params) => unwrap(http.get('/notifications', { params })),
  unreadCount: () => unwrap(http.get('/notifications/unread-count')),
  markRead: (id) => unwrap(http.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(http.patch('/notifications/read-all')),
};
