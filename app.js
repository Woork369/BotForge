// app.js
const WORKER_URL = 'https://jolly-butterfly-2e4a.wooork369.workers.dev';

// Тема
const initTheme = () => {
    const saved = localStorage.getItem('bf_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
};
initTheme();

function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('bf_theme', next);
}

// Утилиты
function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function toast(msg, type = 'info') {
    let c = document.getElementById('toast-container');
    if (!c) { c = document.createElement('div'); c.id = 'toast-container'; document.body.appendChild(c); }
    const t = document.createElement('div');
    t.className = 'toast';
    t.style.borderLeftColor = type === 'error' ? 'var(--danger)' : (type === 'success' ? 'var(--success)' : 'var(--primary)');
    t.innerHTML = msg;
    c.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3000);
}

// ===== Боты — привязаны к текущему пользователю =====
function _botsKey() {
    const u = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
    return u ? `bf_bots_${u.id}` : 'bf_bots_anonymous';
}

function getBots() {
    try { return JSON.parse(localStorage.getItem(_botsKey()) || '[]'); } catch { return []; }
}
function saveBots(bots) { localStorage.setItem(_botsKey(), JSON.stringify(bots)); }

function getActiveBot() {
    const u = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
    if (!u) return null;
    const id = localStorage.getItem(`bf_active_bot_${u.id}`);
    return getBots().find(b => b.id === id);
}

function setActiveBot(id) {
    const u = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
    if (u) localStorage.setItem(`bf_active_bot_${u.id}`, id);
}

// ===== Сайдбар с меню пользователя =====
function renderSidebar(activePage) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
    const userBlock = user ? `
        <div class="user-menu">
            <div class="user-avatar">${
                user.photo_url
                    ? `<img src="${escapeHtml(user.photo_url)}" alt="">`
                    : escapeHtml((user.first_name || user.username || 'U').charAt(0).toUpperCase())
            }</div>
            <div class="user-info">
                <div class="user-name">${escapeHtml(user.first_name || user.username || 'Пользователь')}</div>
                <div class="user-username">${user.username ? '@' + escapeHtml(user.username) : ''}</div>
            </div>
            <button class="user-logout" onclick="logout()" title="Выйти">⎋</button>
        </div>
    ` : '';

    sidebar.innerHTML = `
        <div class="logo"><div class="logo-icon">⚡</div>BotForge</div>
        <a href="index.html" class="nav-btn ${activePage === 'bots' ? 'active' : ''}">🤖 Мои боты</a>
        <a href="connect.html" class="nav-btn ${activePage === 'connect' ? 'active' : ''}">🔗 Подключить</a>
        <a href="builder.html" class="nav-btn ${activePage === 'builder' ? 'active' : ''}">🎨 Конструктор</a>
        <a href="help.html" class="nav-btn ${activePage === 'help' ? 'active' : ''}">📖 Инструкция</a>
        <div class="sidebar-bottom">
            ${userBlock}
            <button class="theme-toggle" onclick="toggleTheme()">🌓 Сменить тему</button>
        </div>
    `;
}