renderSidebar('builder');

let bots = getBots();
let activeId = localStorage.getItem('bf_active_bot_id');
let currentBot = bots.find(b => String(b.id) === String(activeId)) || null;

if (!currentBot && bots.length > 0) {
    currentBot = bots[0];
    localStorage.setItem('bf_active_bot_id', currentBot.id);
}
if (!currentBot) {
    location.href = 'connect.html';
    throw new Error('No bot');
}
if (!currentBot.flow || !Array.isArray(currentBot.flow.nodes)) {
    currentBot.flow = getDefaultFlow();
}

document.getElementById('active-bot-name').innerText = `${currentBot.firstName} (@${currentBot.username})`;

let nodes = currentBot.flow.nodes;
let connections = currentBot.flow.connections || [];
let selectedId = null;
let draggingNode = null;
let offset = { x: 0, y: 0 };
let connectingFrom = null;

const canvas = document.getElementById('canvas');
const svg = document.getElementById('connections-layer');
const SVG_NS = 'http://www.w3.org/2000/svg';

(function initDefs() {
    const defs = document.createElementNS(SVG_NS, 'defs');
    const grad = document.createElementNS(SVG_NS, 'linearGradient');
    grad.setAttribute('id', 'grad-stroke');
    grad.setAttribute('x1', '0'); grad.setAttribute('y1', '0');
    grad.setAttribute('x2', '1'); grad.setAttribute('y2', '0');
    const s1 = document.createElementNS(SVG_NS, 'stop');
    s1.setAttribute('offset', '0%'); s1.setAttribute('stop-color', '#8b5cf6');
    const s2 = document.createElementNS(SVG_NS, 'stop');
    s2.setAttribute('offset', '100%'); s2.setAttribute('stop-color', '#2aabee');
    grad.appendChild(s1); grad.appendChild(s2); defs.appendChild(grad);
    svg.appendChild(defs);
})();

function renderCanvas() {
    canvas.querySelectorAll('.node').forEach(n => n.remove());
    nodes.forEach(node => {
        const el = document.createElement('div');
        el.className = 'node' + (node.id === selectedId ? ' selected' : '') + (node.type === 'start' ? ' node-start' : '');
        el.id = node.id;
        el.style.left = node.x + 'px';
        el.style.top = node.y + 'px';

        const btns = (node.buttons || []).map(b => `<span class="mini-tg-btn">${escapeHtml(b)}</span>`).join('');
        el.innerHTML = `
            ${node.type !== 'start' ? `<div class="port port-in" title="Вход"></div>` : ''}
            <div class="node-header">
                <span>${node.type === 'start' ? '🚀 ' : '💬 '}${escapeHtml(node.title)}</span>
                ${node.type !== 'start' ? `<span class="node-del" onclick="delNode('${node.id}', event)">✕</span>` : ''}
            </div>
            <div class="node-body">
                <div class="node-text">${escapeHtml(node.text)}</div>
                <div class="node-btns">${btns}</div>
            </div>
            <div class="port port-out" title="Выход"></div>
        `;

        el.addEventListener('mousedown', e => {
            if (e.target.classList.contains('port')) return;
            selectNode(node.id);
            if (e.target.closest('.node-header')) {
                draggingNode = node;
                const r = el.getBoundingClientRect();
                offset.x = e.clientX - r.left;
                offset.y = e.clientY - r.top;
            }
        });

        el.querySelector('.port-out').addEventListener('mousedown', e => {
            e.stopPropagation();
            connectingFrom = node.id;
            document.body.style.cursor = 'crosshair';
        });

        const inP = el.querySelector('.port-in');
        if (inP) {
            inP.addEventListener('mouseup', e => {
                e.stopPropagation();
                if (connectingFrom && connectingFrom !== node.id) {
                    const exists = connections.some(c => c.from === connectingFrom && c.to === node.id);
                    if (!exists) {
                        connections.push({ from: connectingFrom, to: node.id });
                        saveCurrentFlow(true);
                    }
                }
                connectingFrom = null;
                document.body.style.cursor = '';
                removeTempLine();
                drawLines();
            });
        }

        canvas.appendChild(el);
    });
    drawLines();
}

function drawLines() {
    svg.querySelectorAll('path:not(#temp-conn)').forEach(p => p.remove());
    const cRect = canvas.getBoundingClientRect();
    connections.forEach((c, idx) => {
        const f = document.getElementById(c.from);
        const t = document.getElementById(c.to);
        if (!f || !t) return;
        const po = f.querySelector('.port-out');
        const pi = t.querySelector('.port-in');
        if (!po || !pi) return;
        const p1 = po.getBoundingClientRect();
        const p2 = pi.getBoundingClientRect();
        const x1 = p1.left + p1.width / 2 - cRect.left;
        const y1 = p1.top + p1.height / 2 - cRect.top;
        const x2 = p2.left + p2.width / 2 - cRect.left;
        const y2 = p2.top + p2.height / 2 - cRect.top;
        const dx = Math.max(40, Math.abs(x2 - x1) * 0.5);
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`);
        path.setAttribute('stroke', 'url(#grad-stroke)');
        path.setAttribute('stroke-width', '2.5');
        path.setAttribute('fill', 'none');
        path.style.pointerEvents = 'stroke';
        path.style.cursor = 'pointer';
        path.onmouseenter = () => path.setAttribute('stroke-width', '4');
        path.onmouseleave = () => path.setAttribute('stroke-width', '2.5');
        path.onclick = () => {
            if (!confirm('Удалить эту связь?')) return;
            connections.splice(idx, 1);
            saveCurrentFlow(true);
            drawLines();
        };
        svg.appendChild(path);
    });
}

function drawTempLine(e) {
    if (!connectingFrom) return;
    let t = document.getElementById('temp-conn');
    if (!t) {
        t = document.createElementNS(SVG_NS, 'path');
        t.id = 'temp-conn';
        t.setAttribute('stroke', '#2aabee');
        t.setAttribute('stroke-width', '2');
        t.setAttribute('stroke-dasharray', '6 4');
        t.setAttribute('fill', 'none');
        svg.appendChild(t);
    }
    const f = document.getElementById(connectingFrom);
    if (!f) return;
    const po = f.querySelector('.port-out');
    if (!po) return;
    const p1 = po.getBoundingClientRect();
    const cRect = canvas.getBoundingClientRect();
    const x1 = p1.left + p1.width / 2 - cRect.left;
    const y1 = p1.top + p1.height / 2 - cRect.top;
    const x2 = e.clientX - cRect.left;
    const y2 = e.clientY - cRect.top;
    const dx = Math.max(40, Math.abs(x2 - x1) * 0.5);
    t.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`);
}

function removeTempLine() {
    const t = document.getElementById('temp-conn');
    if (t) t.remove();
}

window.addEventListener('mousemove', e => {
    if (draggingNode) {
        const cRect = canvas.getBoundingClientRect();
        draggingNode.x = Math.max(0, e.clientX - cRect.left - offset.x);
        draggingNode.y = Math.max(0, e.clientY - cRect.top - offset.y);
        const el = document.getElementById(draggingNode.id);
        if (el) { el.style.left = draggingNode.x + 'px'; el.style.top = draggingNode.y + 'px'; }
        drawLines();
    }
    if (connectingFrom) drawTempLine(e);
});

window.addEventListener('mouseup', () => {
    if (draggingNode) saveCurrentFlow(true);
    draggingNode = null;
    if (connectingFrom) {
        connectingFrom = null;
        document.body.style.cursor = '';
        removeTempLine();
    }
});

function addNode(type) {
    const id = 'node_' + Date.now();
    nodes.push({ id, type: type || 'message', title: 'Новый шаг', text: 'Текст сообщения...', buttons: [], x: 260 + Math.random() * 120, y: 180 + Math.random() * 120 });
    renderCanvas();
    selectNode(id);
    saveCurrentFlow(true);
}

function delNode(id, e) {
    if (e) e.stopPropagation();
    const startNode = nodes.find(n => n.type === 'start');
    if (startNode && startNode.id === id) {
        toast('Стартовый блок нельзя удалить', 'warn');
        return;
    }
    if (!confirm('Удалить этот блок?')) return;
    nodes = nodes.filter(n => n.id !== id);
    connections = connections.filter(c => c.from !== id && c.to !== id);
    if (selectedId === id) {
        selectedId = null;
        document.getElementById('no-sel').style.display = 'flex';
        document.getElementById('editor-fields').style.display = 'none';
    }
    renderCanvas();
    saveCurrentFlow(true);
}

function selectNode(id) {
    selectedId = id;
    document.querySelectorAll('.node').forEach(n => n.classList.remove('selected'));
    const el = document.getElementById(id);
    if (el) el.classList.add('selected');
    const node = nodes.find(n => n.id === id);
    if (!node) return;
    document.getElementById('no-sel').style.display = 'none';
    document.getElementById('editor-fields').style.display = 'flex';
    document.getElementById('ed-title').value = node.title;
    document.getElementById('ed-text').value = node.text;
    document.getElementById('ed-buttons').value = (node.buttons || []).join(', ');
}

function updateNodeData() {
    const node = nodes.find(n => n.id === selectedId);
    if (!node) return;
    node.title = document.getElementById('ed-title').value;
    node.text = document.getElementById('ed-text').value;
    const raw = document.getElementById('ed-buttons').value;
    node.buttons = raw ? raw.split(',').map(s => s.trim()).filter(Boolean) : [];
    renderCanvas();
    saveCurrentFlow(true);
}

function duplicateSelectedNode() {
    if (!selectedId) return;
    const node = nodes.find(n => n.id === selectedId);
    if (!node) return;
    const newId = 'node_' + Date.now();
    nodes.push({ ...node, id: newId, type: 'message', title: node.title + ' (копия)', x: node.x + 40, y: node.y + 40 });
    renderCanvas();
    selectNode(newId);
    saveCurrentFlow(true);
}

function saveCurrentFlow(silent = false) {
    currentBot.flow = { nodes, connections };
    const all = getBots().map(b => String(b.id) === String(currentBot.id) ? currentBot : b);
    saveBots(all);
    const ind = document.getElementById('save-indicator');
    if (ind) {
        ind.style.opacity = '1';
        ind.innerText = '✓ Сохранено локально';
        clearTimeout(ind._t);
        ind._t = setTimeout(() => { ind.style.opacity = '0'; }, 1200);
    }
    if (!silent) toast('💾 Схема сохранена в браузере', 'success');
}

// Синхронизация изменений с Cloudflare KV (обновление живого бота)
async function syncToCloud() {
    const btn = event.target;
    const originalText = btn.innerHTML;
    btn.innerHTML = '⏳ Обновление...';
    btn.disabled = true;

    try {
        const response = await fetch(`${WORKER_URL}/api/connect`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                token: currentBot.token, 
                flow: currentBot.flow 
            })
        });

        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || 'Ошибка сервера');

        toast('☁️ Бот успешно обновлен в облаке!', 'success');
    } catch (err) {
        toast(`❌ Ошибка обновления: ${escapeHtml(err.message)}`, 'error');
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

renderCanvas();
if (nodes.length) selectNode(nodes[0].id);