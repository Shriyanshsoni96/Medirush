import { http, unwrap } from './client.js';

/** All backend calls, grouped by resource. Pages/hooks import from here only. */

export const authApi = {
  login: (body) => unwrap(http.post('/auth/customer/login', body)),
  register: (body) => unwrap(http.post('/auth/customer/register', body)),
  me: () => unwrap(http.get('/auth/me')),
};

export const configApi = {
  public: () => unwrap(http.get('/config/public')),
};

export const catalogApi = {
  categories: () => unwrap(http.get('/categories')),
  search: (params) => unwrap(http.get('/medicines', { params })),
  popular: (params) => unwrap(http.get('/medicines/popular', { params })),
  medicine: (slug, params) => unwrap(http.get(`/medicines/${slug}`, { params })),
  templates: () => unwrap(http.get('/templates')),
  template: (slug, params) => unwrap(http.get(`/templates/${slug}`, { params })),
  featuredPharmacies: (params) => unwrap(http.get('/pharmacies/featured', { params })),
};

export const customerApi = {
  me: () => unwrap(http.get('/customers/me')),
  update: (body) => unwrap(http.patch('/customers/me', body)),
  changePassword: (body) => unwrap(http.patch('/customers/me/password', body)),
  frequent: (params) => unwrap(http.get('/customers/me/frequent', { params })),
};

export const addressApi = {
  list: () => unwrap(http.get('/addresses')),
  create: (body) => unwrap(http.post('/addresses', body)),
  update: (id, body) => unwrap(http.patch(`/addresses/${id}`, body)),
  setDefault: (id) => unwrap(http.patch(`/addresses/${id}/default`)),
  remove: (id) => unwrap(http.delete(`/addresses/${id}`)),
};

export const orderApi = {
  quote: (body) => unwrap(http.post('/orders/quote', body)),
  place: (body) => unwrap(http.post('/orders', body)),
  list: (params) => unwrap(http.get('/orders/my', { params })),
  get: (id) => unwrap(http.get(`/orders/${id}`)),
  demoPay: (id, outcome) => unwrap(http.post(`/orders/${id}/payment/demo`, { outcome })),
  switchToCod: (id) => unwrap(http.post(`/orders/${id}/payment/switch-to-cod`)),
  cancel: (id) => unwrap(http.patch(`/orders/${id}/cancel`)),
  review: (id, body) => unwrap(http.post(`/orders/${id}/review`, body)),
  reorder: (id) => unwrap(http.post(`/orders/${id}/reorder`)),
};

export const notificationApi = {
  list: (params) => unwrap(http.get('/notifications', { params })),
  unreadCount: () => unwrap(http.get('/notifications/unread-count')),
  markRead: (id) => unwrap(http.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(http.patch('/notifications/read-all')),
};
