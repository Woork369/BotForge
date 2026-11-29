const AUTH_KEY = 'bf_user';

function getCurrentUser() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { return null; }
}

function saveUser(user) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(user));
}

async function logout() {
    if (!confirm('Выйти из аккаунта?')) return;
    try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
    Session.token = null;
    localStorage.removeItem(AUTH_KEY);
    location.href = 'auth.html';
}

function requireAuth() {
    if (!Session.token || !getCurrentUser()) {
        location.href = 'auth.html';
        return false;
    }
    return true;
}