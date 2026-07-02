const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function getToken() {
  return localStorage.getItem('token');
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data.error || 'Something went wrong';
    throw new Error(message);
  }
  return data;
}

export const api = {
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  getMe: () => request('/api/users/me'),
  updateMe: (payload) => request('/api/users/me', { method: 'PATCH', body: payload }),
  updateLocation: (payload) => request('/api/users/me/location', { method: 'PATCH', body: payload }),
  updateAvailability: (payload) =>
    request('/api/users/me/availability', { method: 'PATCH', body: payload }),
  getNearby: (radius) => request(`/api/users/nearby${radius ? `?radius=${radius}` : ''}`),
  like: (userId) => request(`/api/matches/like/${userId}`, { method: 'POST' }),
  pass: (userId) => request(`/api/matches/pass/${userId}`, { method: 'POST' }),
  getMatches: () => request('/api/matches'),
  getMessages: (matchId) => request(`/api/messages/${matchId}`),
  sendMessage: (matchId, text) =>
    request(`/api/messages/${matchId}`, { method: 'POST', body: { text } }),
};

export { API_URL, getToken };
