// auth.js — авторизация пользователя
const AUTH_KEY = 'bf_user';

function getCurrentUser() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { return null; }
}

function saveUser(user) {
    localStorage.setItem(AUTH_KEY, JSON.stringify(user));
}

function logout() {
    if (!confirm('Выйти из аккаунта?')) return;
    localStorage.removeItem(AUTH_KEY);
    location.href = 'auth.html';
}

// Проверка авторизации — вызывать в начале каждой страницы
function requireAuth() {
    if (!getCurrentUser()) {
        location.href = 'auth.html';
        return false;
    }
    return true;
}

// ===== Callback от Telegram Login Widget =====
// ВАЖНО: привязываем к window, иначе виджет не найдёт функцию.
// Документация: https://core.telegram.org/widgets/login
window.onTelegramAuth = function(user) {
    if (!user || !user.id) {
        if (typeof toast === 'function') toast('Ошибка авторизации Telegram', 'error');
        return;
    }
    saveUser({
        id: String(user.id),
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        username: user.username || '',
        photo_url: user.photo_url || '',
        auth_date: user.auth_date || Math.floor(Date.now() / 1000),
        method: 'telegram'
    });
    location.href = 'index.html';
};