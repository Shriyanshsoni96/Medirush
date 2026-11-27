import { http, unwrap } from './client.js';

/** Every rider-app backend call. */

export const authApi = {
  login: (body) => unwrap(http.post('/auth/rider/login', body)),
  register: (body) => unwrap(http.post('/auth/rider/register', body)),
  me: () => unwrap(http.get('/auth/me')),
};

export const riderApi = {
  me: () => unwrap(http.get('/rider/me')),
  setAvailability: (isOnline) => unwrap(http.patch('/rider/me/availability', { isOnline })),
  earnings: () => unwrap(http.get('/rider/earnings/summary')),
};

export const deliveryApi = {
  requests: () => unwrap(http.get('/rider/requests')),
  accept: (id) => unwrap(http.post(`/rider/requests/${id}/accept`)),
  reject: (id) => unwrap(http.post(`/rider/requests/${id}/reject`)),
  active: () => unwrap(http.get('/rider/deliveries/active')),
  history: (params) => unwrap(http.get('/rider/deliveries', { params })),
  get: (id) => unwrap(http.get(`/rider/deliveries/${id}`)),
  step: (id, status) => unwrap(http.patch(`/rider/deliveries/${id}/status`, { status })),
  complete: (id, body) => unwrap(http.post(`/rider/deliveries/${id}/complete`, body)),
  fail: (id, body) => unwrap(http.post(`/rider/deliveries/${id}/fail`, body)),
};

export const notificationApi = {
  unreadCount: () => unwrap(http.get('/notifications/unread-count')),
};
