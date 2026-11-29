const API_BASE = 'https://workers.dev';

const Session = {
  get token() { return localStorage.getItem('bf_session') || null; },
  set token(v) { v ? localStorage.setItem('bf_session', v) : localStorage.removeItem('bf_session'); },
};

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (Session.token) headers['Authorization'] = `Bearer ${Session.token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    Session.token = null;
    localStorage.removeItem('bf_user');
    location.href = 'auth.html';
    throw new Error('unauthorized');
  }
  return data;
}
