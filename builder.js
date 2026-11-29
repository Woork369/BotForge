if (!requireAuth()) throw new Error('redirect');
renderSidebar('builder');
const bot = getActiveBot();
if (!bot) location.href = 'connect.html';

document.getElementById('bot-name').innerText = `Редактирование: ${bot.name}`;
let nodes = bot.flow.nodes || [];
let connections = bot.flow.connections || [];
let selectedId = null;
let isDragging = false;
let dragNode = null;
let offset = { x: 0, y: 0 };
let connectingFrom = null;

function renderCanvas() {
    const canvas = document.getElementById('canvas');
    Array.from(canvas.children).forEach(c => { if (c.id !== 'svg-lines') c.remove(); });

    nodes.forEach(node => {
        const el = document.createElement('div');
        el.className = `node ${node.id === selectedId ? 'active' : ''}`;
        el.id = `node-${node.id}`;
        el.style.left = node.x + 'px'; el.style.top = node.y + 'px';
        const btns = (node.buttons || []).map(b => `<span class="mini-btn">${escapeHtml(b)}</span>`).join('');
        const del = node.type !== 'start' ? `<span class="node-del" onclick="delNode('${node.id}', event)">✕</span>` : '';

        el.innerHTML = `
            ${node.type !== 'start' ? `<div class="port in"></div>` : ''}
            <div class="node-header"><span>${escapeHtml(node.title)}</span>${del}</div>
            <div class="node-body"><div>${escapeHtml(node.text)}</div><div class="node-btns">${btns}</div></div>
            <div class="port out"></div>
        `;

        const startDrag = (cx, cy) => {
            selectedId = node.id;
            document.querySelectorAll('.node').forEach(n => n.classList.remove('active'));
            el.classList.add('active');
            renderInspector();
            isDragging = true; dragNode = node;
            const rect = el.getBoundingClientRect();
            offset.x = cx - rect.left; offset.y = cy - rect.top;
            if (window.innerWidth <= 768) document.getElementById('inspector').classList.add('active');
        };

        el.addEventListener('mousedown', e => { if(!e.target.closest('.port') && !e.target.closest('.node-del')) startDrag(e.clientX, e.clientY); });
        el.addEventListener('touchstart', e => { if(!e.target.closest('.port') && !e.target.closest('.node-del')) startDrag(e.touches[0].clientX, e.touches[0].clientY); }, {passive: true});

        el.querySelector('.port.out').onmousedown = e => { e.stopPropagation(); connectingFrom = node.id; };
        el.querySelector('.port.out').ontouchstart = e => { e.stopPropagation(); connectingFrom = node.id; };

        const inP = el.querySelector('.port.in');
        if (inP) {
            const finish = e => { e.stopPropagation(); if (connectingFrom && connectingFrom !== node.id) { connections.push({ from: connectingFrom, to: node.id }); saveFlow(); drawLines(); } connectingFrom = null; };
            inP.onmouseup = finish; inP.ontouchend = finish;
        }
        canvas.appendChild(el);
    });
    drawLines();
}

function drawLines() {
    const svg = document.getElementById('svg-lines'); svg.innerHTML = '';
    const cRect = document.getElementById('canvas').getBoundingClientRect();
    connections.forEach(c => {
        const f = document.querySelector(`#node-${c.from} .port.out`);
        const t = document.querySelector(`#node-${c.to} .port.in`);
        if (!f || !t) return;
        const r1 = f.getBoundingClientRect(), r2 = t.getBoundingClientRect();
        const x1 = r1.left + 8 - cRect.left + document.getElementById('canvas').scrollLeft;
        const y1 = r1.top + 8 - cRect.top + document.getElementById('canvas').scrollTop;
        const x2 = r2.left + 8 - cRect.left + document.getElementById('canvas').scrollLeft;
        const y2 = r2.top + 8 - cRect.top + document.getElementById('canvas').scrollTop;
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const dx = Math.max(40, Math.abs(x2-x1)*0.5);
        path.setAttribute('d', `M ${x1} ${y1} C ${x1+dx} ${y1}, ${x2-dx} ${y2}, ${x2} ${y2}`);
        path.setAttribute('stroke', 'var(--primary)'); path.setAttribute('stroke-width', '3'); path.setAttribute('fill', 'none');
        svg.appendChild(path);
    });
}

const move = (cx, cy) => {
    if (!isDragging || !dragNode) return;
    const rect = document.getElementById('canvas').getBoundingClientRect();
    dragNode.x = Math.max(0, cx - rect.left - offset.x + document.getElementById('canvas').scrollLeft);
    dragNode.y = Math.max(0, cy - rect.top - offset.y + document.getElementById('canvas').scrollTop);
    const el = document.getElementById(`node-${dragNode.id}`);
    if (el) { el.style.left = dragNode.x + 'px'; el.style.top = dragNode.y + 'px'; }
    drawLines();
};

document.addEventListener('mousemove', e => move(e.clientX, e.clientY));
document.addEventListener('touchmove', e => { if(isDragging) { move(e.touches[0].clientX, e.touches[0].clientY); if(e.cancelable) e.preventDefault(); } }, {passive: false});
document.addEventListener('mouseup', () => { if(isDragging) { isDragging = false; saveFlow(); } });
document.addEventListener('touchend', () => { if(isDragging) { isDragging = false; saveFlow(); } });

function renderInspector() {
    const node = nodes.find(n => n.id === selectedId);
    document.getElementById('inspector-empty').style.display = node ? 'none' : 'block';
    document.getElementById('inspector-fields').style.display = node ? 'block' : 'none';
    if (node) {
        document.getElementById('edit-title').value = node.title;
        document.getElementById('edit-text').value = node.text;
        document.getElementById('edit-buttons').value = (node.buttons || []).join(', ');
    }
}

function updateNode() {
    const node = nodes.find(n => n.id === selectedId); if (!node) return;
    node.title = document.getElementById('edit-title').value;
    node.text = document.getElementById('edit-text').value;
    node.buttons = document.getElementById('edit-buttons').value.split(',').map(s=>s.trim()).filter(Boolean);
    const el = document.getElementById(`node-${node.id}`);
    if (el) {
        el.querySelector('.node-header span').innerText = node.title;
        el.querySelector('.node-body div').innerText = node.text;
        el.querySelector('.node-btns').innerHTML = node.buttons.map(b=>`<span class="mini-btn">${escapeHtml(b)}</span>`).join('');
    }
    saveFlow();
}

function addNode() {
    const id = 'node_' + Date.now();
    nodes.push({ id, type: 'message', title: 'Новый шаг', text: 'Текст', buttons: [], x: 100, y: 100 });
    renderCanvas(); saveFlow();
}
function delNode(id, e) { e.stopPropagation(); nodes = nodes.filter(n=>n.id!==id); connections = connections.filter(c=>c.from!==id&&c.to!==id); renderCanvas(); saveFlow(); }

function saveFlow() {
    bot.flow = { nodes, connections };
    const bots = getBots().map(b => b.id === bot.id ? bot : b);
    saveBots(bots);
}

async function syncToCloud() {
    toast('⏳ Сохранение...');
    try {
        const res = await fetch(`${WORKER_URL}/api/connect`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: bot.token, flow: bot.flow })
        });
        const data = await res.json();
        if(!data.ok) throw new Error(data.error);
        toast('✅ Бот обновлен в облаке!', 'success');
    } catch (err) { toast(`❌ Ошибка: ${err.message}`, 'error'); }
}

renderCanvas();