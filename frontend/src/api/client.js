import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || API_BASE_URL || window.location.origin).replace(/\/$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pulsechat_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Resolves a stored media URL (/uploads/...) against the backend origin when configured.
 */
export const getMediaUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

export const authAPI = {
  register: (formData) => api.post('/auth/register', formData),
  login: (payload) => api.post('/auth/login', payload),
  me: () => api.get('/auth/me'),
  changePassword: (payload) => api.put('/auth/password', payload),
};

export const usersAPI = {
  search: (query = '') => api.get('/users', { params: { search: query } }),
  relationship: (userId) => api.get(`/users/${userId}/relationship`),
  follow: (userId) => api.post(`/users/${userId}/follow`),
  unfollow: (userId) => api.post(`/users/${userId}/unfollow`),
};

export const messagesAPI = {
  conversations: () => api.get('/messages/conversations'),
  history: (userId) => api.get(`/messages/${userId}`),
  sendText: (receiverId, text) => api.post('/messages', { receiverId, text }),
  sendMedia: (formData) => api.post('/messages', formData),
  markRead: (userId) => api.post(`/messages/${userId}/read`),
};

export const statusAPI = {
  list: () => api.get('/status'),
  create: (formData) => api.post('/status', formData),
  markViewed: (statusId) => api.post(`/status/${statusId}/view`),
  remove: (statusId) => api.delete(`/status/${statusId}`),
};

export const groupsAPI = {
  list: () => api.get('/groups'),
  create: (formData) => api.post('/groups', formData),
  get: (groupId) => api.get(`/groups/${groupId}`),
  update: (groupId, formData) => api.put(`/groups/${groupId}`, formData),
  addMembers: (groupId, memberIds) => api.post(`/groups/${groupId}/members`, { memberIds }),
  removeMember: (groupId, memberId) => api.delete(`/groups/${groupId}/members/${memberId}`),
  messages: (groupId) => api.get(`/groups/${groupId}/messages`),
  sendText: (groupId, text) => api.post(`/groups/${groupId}/messages`, { text }),
  sendMedia: (groupId, formData) => api.post(`/groups/${groupId}/messages`, formData),
};

export const notificationsAPI = {
  vapidPublicKey: () => api.get('/notifications/vapid-public-key'),
  subscribe: (subscription) => api.post('/notifications/subscribe', { subscription }),
  unsubscribe: (endpoint) => api.delete('/notifications/unsubscribe', { data: { endpoint } }),
  test: () => api.post('/notifications/test'),
};

export default api;
