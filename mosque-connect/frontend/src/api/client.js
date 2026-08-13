const BASE = '/api';

function getToken() {
  return localStorage.getItem('mc_token');
}

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  listMosques: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/mosques${qs ? `?${qs}` : ''}`);
  },
  getMosque: (id) => request(`/mosques/${id}`),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),

  // mosque admin
  getMyMosque: () => request('/admin/mosque', { auth: true }),
  updateMyMosque: (fields) => request('/admin/mosque', { method: 'PUT', body: fields, auth: true }),
  getMySchedule: () => request('/admin/prayer-schedule', { auth: true }),
  setRecurringTime: (prayer_name, time) =>
    request('/admin/prayer-schedule/recurring', {
      method: 'PUT',
      body: { prayer_name, time },
      auth: true,
    }),
  addOverride: (payload) =>
    request('/admin/prayer-schedule/override', { method: 'POST', body: payload, auth: true }),
  deleteSchedule: (id) => request(`/admin/prayer-schedule/${id}`, { method: 'DELETE', auth: true }),

  // super admin
  listAllMosques: () => request('/superadmin/mosques', { auth: true }),
  createMosque: (payload) =>
    request('/superadmin/mosques', { method: 'POST', body: payload, auth: true }),
  updateMosqueStatus: (id, status) =>
    request(`/superadmin/mosques/${id}/status`, { method: 'PUT', body: { status }, auth: true }),
  resetAdminPassword: (adminId) =>
    request(`/superadmin/admins/${adminId}/reset`, { method: 'POST', auth: true }),
};

export { getToken };
