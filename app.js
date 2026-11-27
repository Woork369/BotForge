// Адрес вашего развернутого воркера в Cloudflare
const WORKER_URL = 'https://jolly-butterfly-2e4a.wooork369.workers.dev/';

(function initTheme() {
    const saved = localStorage.getItem('bf_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
})();

function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('bf_theme', next);
    updateThemeButtonText();
}

function updateThemeButtonText() {
    const btn = document.getElementById('theme-toggle-btn');
    if (!btn) return;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    btn.innerHTML = isLight ? '🌙 Тёмная тема' : '☀️ Светлая тема';
}

function renderSidebar(activePage) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    const plan = localStorage.getItem('bf_plan') || 'Start Free';
    const bots = getBots();
    const activeId = localStorage.getItem('bf_active_bot_id');
    const activeBot = bots.find(b => String(b.id) === String(activeId));

    sidebar.innerHTML = `
        <div class="brand">
            <div class="brand-logo">✈️</div>
            <div>
                <div class="brand-text">BotForge</div>
                <div style="font-size: 11px; color: var(--text-muted);">Cloud Engine 24/7</div>
            </div>
        </div>
        <nav class="nav-menu">
            <a href="index.html" class="nav-item ${activePage === 'bots' ? 'active' : ''}">🤖 Мои боты</a>
            <a href="connect.html" class="nav-item ${activePage === 'connect' ? 'active' : ''}">🔌 Подключить бота</a>
            <a href="builder.html" class="nav-item ${activePage === 'builder' ? 'active' : ''}">🎨 Конструктор</a>
            <a href="pricing.html" class="nav-item ${activePage === 'pricing' ? 'active' : ''}">💎 Тарифы</a>
        </nav>
        <button class="btn theme-btn" id="theme-toggle-btn" onclick="toggleTheme()"></button>
        <div class="card-panel" style="padding: 12px; border-radius: 12px;">
            <div style="font-size: 12px; font-weight: 700;">Активный тариф</div>
            <div style="font-size: 13px; color: var(--tg-blue); font-weight: 700; margin-top: 2px;">${plan}</div>
        </div>
        ${activeBot ? `
        <div class="card-panel" style="padding: 12px; border-radius: 12px; margin-top: 8px;">
            <div style="font-size: 11px; color: var(--text-muted);">Активный бот</div>
            <div style="font-size: 13px; font-weight: 700; margin-top: 2px; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(activeBot.firstName)}</div>
        </div>` : ''}
    `;
    updateThemeButtonText();
}

function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
    ));
}

function getBots() {
    try { return JSON.parse(localStorage.getItem('bf_bots') || '[]'); }
    catch { return []; }
}

function saveBots(bots) { 
    localStorage.setItem('bf_bots', JSON.stringify(bots)); 
}

function getDefaultFlow() {
    return {
        nodes: [
            { id: 'node_1', type: 'start', title: 'Команда /start', text: 'Привет! 👋 Я работаю 24/7 на серверах Cloudflare!', buttons: ['🔥 Узнать подробнее', '📞 Контакты'], x: 60, y: 80 },
            { id: 'node_2', type: 'message', title: 'Следующий шаг', text: 'Отлично! Напиши свой вопрос прямо в этот чат 👇', buttons: ['🔄 В начало'], x: 380, y: 120 }
        ],
        connections: [{ from: 'node_1', to: 'node_2' }]
    };
}

// ===== Toast-уведомления =====
function toast(msg, type = 'info') {
    let c = document.getElementById('toast-container');
    if (!c) { c = document.createElement('div'); c.id = 'toast-container'; document.body.appendChild(c); }
    const colors = { info: 'var(--tg-blue)', success: 'var(--success)', error: 'var(--danger)', warn: '#f59e0b' };
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.borderLeftColor = colors[type] || colors.info;
    el.innerHTML = msg;
    c.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 3200);
}