if (!requireAuth()) throw new Error('redirect');
renderSidebar('builder');

let bot = null;
let nodes = [];
let connections = [];
let selectedId = null;

// Состояния взаимодействия (ПК + Тач)
let isDragging = false;
let dragNode = null;
let dragMoved = false;
let offset = { x: 0, y: 0 };

let isPanning = false;
let panStart = { x: 0, y: 0, scrollLeft: 0, scrollTop: 0 };

let connectingFrom = null; // { nodeId, portIndex }

const BLOCK_TYPES = {
    start:     { label: '🚀 Старт',        desc: 'Начало сценария по /start', color: '#10b981', hasIn: false, defaultTitle: 'Старт', text: '👋 Привет, {{first_name}}!\nВыберите действие:' },
    message:   { label: '💬 Сообщение',    desc: 'Текст, HTML и кнопки-переходы', color: '#6366f1', hasIn: true,  defaultTitle: 'Сообщение', text: 'Текст сообщения' },
    input:     { label: '⌨️ Ввод текста',  desc: 'Ждёт ответ и пишет в переменную', color: '#8b5cf6', hasIn: true,  defaultTitle: 'Ввод ответа', text: 'Напишите ваш ответ:', varName: 'answer' },
    variable:  { label: '📦 Переменная',   desc: 'Задать или изменить значение', color: '#06b6d4', hasIn: true,  defaultTitle: 'Переменная', text: '10', varName: 'balance', varOp: 'add' },
    condition: { label: '🔀 Условие',      desc: 'Ветвление «Да» или «Нет»', color: '#f59e0b', hasIn: true,  defaultTitle: 'Проверка', text: '{{balance}}', condOp: 'gte', condValue: '10' },
    stars:     { label: '⭐ Оплата Stars', desc: 'Приём оплаты в звёздах (XTR)', color: '#eab308', hasIn: true,  defaultTitle: 'Оплата доступа', text: 'Оплата доступа через Telegram Stars', starsAmount: 50 },
    delay:     { label: '⏳ Задержка',     desc: 'Пауза перед следующим шагом', color: '#64748b', hasIn: true,  defaultTitle: 'Пауза', text: '2' },
    action:    { label: '⚡ Действие',     desc: 'Уведомление админу или сброс', color: '#ec4899', hasIn: true,  defaultTitle: 'Заявка админу', text: '🔔 Новая заявка от {{first_name}} ({{username}}): {{answer}}', actionType: 'notify_owner' }
};

(async function () {
    injectMobileStyles();
    enhanceUI();

    const me = await api('/api/me');
    if (!me.ok) return;
    saveUser(me.user);

    const activeId = localStorage.getItem('bf_active_bot');
    const list = await api('/api/bots');
    if (!activeId || !list.ok) return location.href = 'connect.html';

    bot = list.bots.find(b => b.id === activeId);
    if (!bot) return location.href = 'connect.html';

    document.getElementById('bot-name').innerText = `Редактирование: ${bot.name}`;
    nodes = bot.flow?.nodes || [];
    connections = bot.flow?.connections || [];

    connections.forEach(c => { if (c.portIndex === undefined) c.portIndex = 0; });

    setupCanvasPan();
    renderCanvas();
})();

function injectMobileStyles() {
    if (document.getElementById('bf-mobile-styles')) return;
    const style = document.createElement('style');
    style.id = 'bf-mobile-styles';
    style.textContent = `
        #canvas {
            position: relative !important;
            width: 100% !important;
            height: calc(100vh - 150px) !important;
            min-height: 460px !important;
            overflow: auto !important;
            touch-action: none !important;
            user-select: none;
            -webkit-user-select: none;
            background-color: #f8fafc;
            background-image: radial-gradient(#cbd5e1 1px, transparent 1px);
            background-size: 20px 20px;
            border-radius: 14px;
            border: 1px solid #e2e8f0;
        }
        .node {
            position: absolute;
            min-width: 210px;
            max-width: 250px;
            background: #ffffff;
            color: #1e293b;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
            touch-action: none;
            z-index: 2;
        }
        .node.active {
            border-color: #6366f1;
            box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.25);
            z-index: 3;
        }
        .node-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 6px;
            padding: 8px 10px;
            font-weight: 600;
            font-size: 13px;
            border-bottom: 1px solid #f1f5f9;
        }
        .node-badge {
            font-size: 10px;
            padding: 2px 6px;
            border-radius: 6px;
            background: #f1f5f9;
            color: #475569;
            white-space: nowrap;
        }
        .node-body { padding: 8px 10px; }
        .port {
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: #6366f1;
            border: 2px solid #ffffff;
            box-shadow: 0 1px 4px rgba(0,0,0,0.2);
            cursor: pointer;
            transition: transform 0.15s;
            z-index: 5;
        }
        .port.in {
            position: absolute;
            top: -10px;
            left: 50%;
            transform: translateX(-50%);
            background: #10b981;
        }
        .port:hover, .port.connecting {
            transform: scale(1.3);
            background: #f59e0b !important;
            box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.35);
        }
        .port.in:hover { transform: translateX(-50%) scale(1.3); }
        .node-btn-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 5px 8px;
            border-radius: 8px;
            margin-top: 5px;
            font-size: 12px;
            color: #334155;
        }
        .port-btn {
            position: static !important;
            transform: none !important;
            width: 16px;
            height: 16px;
            margin-left: 8px;
            flex-shrink: 0;
        }

        .bf-modal-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(15, 23, 42, 0.45);
            backdrop-filter: blur(2px);
            z-index: 1000;
            display: none;
            align-items: flex-end;
            justify-content: center;
        }
        .bf-modal-backdrop.open { display: flex; }
        .bf-modal-sheet {
            background: #ffffff;
            color: #1e293b;
            width: 100%;
            max-width: 480px;
            border-radius: 20px 20px 0 0;
            padding: 16px 16px 24px;
            box-shadow: 0 -10px 30px rgba(0,0,0,0.15);
            max-height: 80vh;
            overflow-y: auto;
        }
        @media (min-width: 769px) {
            .bf-modal-backdrop { align-items: center; }
            .bf-modal-sheet { border-radius: 16px; }
        }
        .bf-modal-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
            font-weight: 700;
            font-size: 16px;
        }
        .bf-block-grid {
            display: grid;
            grid-template-columns: 1fr;
            gap: 8px;
        }
        .bf-block-card {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 10px 12px;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            background: #f8fafc;
            cursor: pointer;
            text-align: left;
            transition: background 0.15s, border-color 0.15s;
        }
        .bf-block-card:active, .bf-block-card:hover {
            background: #eef2ff;
            border-color: #6366f1;
        }

        .connect-hint {
            position: fixed;
            top: 16px;
            left: 50%;
            transform: translateX(-50%);
            background: #f59e0b;
            color: #000;
            padding: 10px 16px;
            border-radius: 24px;
            font-weight: 600;
            font-size: 13px;
            z-index: 1100;
            display: none;
            box-shadow: 0 4px 15px rgba(0,0,0,0.25);
            text-align: center;
            width: max-content;
            max-width: 90vw;
        }

        @media (max-width: 768px) {
            #canvas { height: calc(100vh - 195px) !important; min-height: 380px !important; }
            #inspector {
                position: fixed !important;
                bottom: 0 !important;
                left: 0 !important;
                right: 0 !important;
                width: 100% !important;
                max-height: 78vh !important;
                overflow-y: auto !important;
                z-index: 950 !important;
                background: #ffffff !important;
                border-radius: 20px 20px 0 0 !important;
                transform: translateY(100%);
                transition: transform 0.25s ease;
                box-shadow: 0 -8px 30px rgba(0,0,0,0.25) !important;
                padding-bottom: 70px !important;
            }
            #inspector.active { transform: translateY(0) !important; }
            .port { width: 22px; height: 22px; }
            .port-btn { width: 20px; height: 20px; }
        }
    `;
    document.head.appendChild(style);
}

function enhanceUI() {
    if (!document.getElementById('bf-add-modal')) {
        const modal = document.createElement('div');
        modal.id = 'bf-add-modal';
        modal.className = 'bf-modal-backdrop';
        modal.onclick = (e) => { if (e.target === modal) closeAddModal(); };

        const cardsHtml = Object.entries(BLOCK_TYPES)
            .filter(([type]) => type !== 'start')
            .map(([type, cfg]) => `
                <button type="button" class="bf-block-card" onclick="selectBlockToAdd('${type}')">
                    <div>
                        <div style="font-weight:600; font-size:14px; color:#0f172a;">${cfg.label}</div>
                        <div style="font-size:12px; color:#64748b; margin-top:2px;">${cfg.desc}</div>
                    </div>
                    <span style="color:#6366f1; font-weight:700; font-size:18px;">+</span>
                </button>
            `).join('');

        modal.innerHTML = `
            <div class="bf-modal-sheet">
                <div class="bf-modal-head">
                    <span>Выберите тип блока</span>
                    <button type="button" onclick="closeAddModal()" style="border:none; background:#f1f5f9; border-radius:8px; padding:4px 10px; cursor:pointer; font-size:14px;">✕</button>
                </div>
                <div class="bf-block-grid">${cardsHtml}</div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    if (!document.getElementById('connect-hint')) {
        const hint = document.createElement('div');
        hint.id = 'connect-hint';
        hint.className = 'connect-hint';
        hint.innerHTML = '🔗 Нажмите на зелёный кружок сверху нужного блока (нажмите сюда для отмены)';
        hint.onclick = () => cancelConnecting();
        document.body.appendChild(hint);
    }

    const fields = document.getElementById('inspector-fields');
    if (fields && !document.getElementById('extra-inspector-fields')) {
        const extra = document.createElement('div');
        extra.id = 'extra-inspector-fields';
        extra.innerHTML = `
            <div id="field-var-wrap" style="margin-top:10px; display:none;">
                <label style="font-size:12px; color:#475569;">Имя переменной (латиницей)</label>
                <input id="edit-varname" type="text" placeholder="например: balance или name" oninput="updateNode()" style="width:100%; margin-top:4px;">
            </div>
            <div id="field-varop-wrap" style="margin-top:10px; display:none;">
                <label style="font-size:12px; color:#475569;">Операция с переменной</label>
                <select id="edit-varop" onchange="updateNode()" style="width:100%; margin-top:4px;">
                    <option value="set">Задать значение (=)</option>
                    <option value="add">Прибавить число (+)</option>
                    <option value="sub">Вычесть число (-)</option>
                </select>
            </div>
            <div id="field-cond-wrap" style="margin-top:10px; display:none;">
                <label style="font-size:12px; color:#475569;">Тип проверки</label>
                <select id="edit-condop" onchange="updateNode()" style="width:100%; margin-top:4px;">
                    <option value="eq">Равно (=)</option>
                    <option value="contains">Содержит текст</option>
                    <option value="gt">Больше (&gt;)</option>
                    <option value="gte">Больше или равно (&gt;=)</option>
                    <option value="lt">Меньше (&lt;)</option>
                </select>
                <label style="font-size:12px; color:#475569; display:block; margin-top:8px;">Значение для сравнения</label>
                <input id="edit-condval" type="text" placeholder="например: 10 или Да" oninput="updateNode()" style="width:100%; margin-top:4px;">
            </div>
            <div id="field-stars-wrap" style="margin-top:10px; display:none;">
                <label style="font-size:12px; color:#475569;">Цена в Telegram Stars (⭐ XTR)</label>
                <input id="edit-stars" type="number" min="1" placeholder="50" oninput="updateNode()" style="width:100%; margin-top:4px;">
            </div>
            <div id="field-action-wrap" style="margin-top:10px; display:none;">
                <label style="font-size:12px; color:#475569;">Тип действия</label>
                <select id="edit-actiontype" onchange="updateNode()" style="width:100%; margin-top:4px;">
                    <option value="notify_owner">Отправить сообщение владельцу бота</option>
                    <option value="clear_vars">Очистить все переменные пользователя</option>
                </select>
            </div>
            <div id="field-url-wrap" style="margin-top:10px; display:none;">
                <label style="font-size:12px; color:#475569;">Кнопка-ссылка (Текст | https://...)</label>
                <input id="edit-urlbtn" type="text" placeholder="🌐 Открыть сайт | https://example.com" oninput="updateNode()" style="width:100%; margin-top:4px;">
            </div>
            <div style="margin-top:12px; padding:8px; background:#f8fafc; border-radius:8px; font-size:11px; color:#64748b; line-height:1.4;">
                Переменные: <code>{{first_name}}</code>, <code>{{username}}</code>, <code>{{user_id}}</code>, <code>{{last_input}}</code> или <code>{{имя_переменной}}</code>
            </div>
        `;
        fields.appendChild(extra);
    }
}

function openAddModal() {
    const modal = document.getElementById('bf-add-modal');
    if (modal) modal.classList.add('open');
}

function closeAddModal() {
    const modal = document.getElementById('bf-add-modal');
    if (modal) modal.classList.remove('open');
}

function addNode(type) {
    if (!type || typeof type !== 'string') {
        openAddModal();
        return;
    }
    selectBlockToAdd(type);
}

function selectBlockToAdd(type = 'message') {
    closeAddModal();
    const cfg = BLOCK_TYPES[type] || BLOCK_TYPES.message;
    const canvasEl = document.getElementById('canvas');
    const id = 'node_' + Date.now();
    nodes.push({
        id,
        type,
        title: cfg.defaultTitle,
        text: cfg.text,
        buttons: [],
        varName: cfg.varName || '',
        varOp: cfg.varOp || 'set',
        condOp: cfg.condOp || 'eq',
        condValue: cfg.condValue || '',
        starsAmount: cfg.starsAmount || 50,
        actionType: cfg.actionType || 'notify_owner',
        urlButton: '',
        x: (canvasEl?.scrollLeft || 0) + 40,
        y: (canvasEl?.scrollTop || 0) + 60
    });
    selectedId = id;
    renderCanvas();
    renderInspector();
    if (window.innerWidth <= 768) document.getElementById('inspector').classList.add('active');
}

function setupCanvasPan() {
    const canvas = document.getElementById('canvas');
    if (!canvas) return;

    const startPan = (cx, cy, target) => {
        if (target !== canvas && target.id !== 'svg-lines') return;
        if (connectingFrom) { cancelConnecting(); return; }
        isPanning = true;
        panStart = { x: cx, y: cy, scrollLeft: canvas.scrollLeft, scrollTop: canvas.scrollTop };
    };

    canvas.addEventListener('mousedown', e => startPan(e.clientX, e.clientY, e.target));
    canvas.addEventListener('touchstart', e => {
        if (e.touches.length === 1) startPan(e.touches[0].clientX, e.touches[0].clientY, e.target);
    }, { passive: true });
}

function startConnecting(nodeId, portIndex, e) {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    connectingFrom = { nodeId, portIndex };
    document.getElementById('connect-hint').style.display = 'block';
    renderCanvas();
}

function cancelConnecting() {
    connectingFrom = null;
    const hint = document.getElementById('connect-hint');
    if (hint) hint.style.display = 'none';
    renderCanvas();
}

function finishConnecting(targetNodeId, e) {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    if (connectingFrom && connectingFrom.nodeId !== targetNodeId) {
        connections = connections.filter(c => !(c.from === connectingFrom.nodeId && (c.portIndex || 0) === connectingFrom.portIndex));
        connections.push({ from: connectingFrom.nodeId, portIndex: connectingFrom.portIndex, to: targetNodeId });
        saveFlow();
    }
    cancelConnecting();
}

function getOutputsForNode(node) {
    if (node.type === 'condition') return ['✅ Да', '❌ Нет'];
    if (node.type === 'stars') return ['✅ После оплаты'];
    if (node.buttons && node.buttons.length > 0) return node.buttons;
    return ['Далее'];
}

function getNodePreviewText(node) {
    if (node.type === 'variable') {
        const opMap = { set: '=', add: '+=', sub: '-=' };
        return `{{${node.varName || 'var'}}} ${opMap[node.varOp || 'set']} ${node.text}`;
    }
    if (node.type === 'stars') {
        return `⭐ ${node.starsAmount || 1} Stars — ${node.text}`;
    }
    if (node.type === 'delay') {
        return `⏳ Ждать ${node.text || 1} сек.`;
    }
    return node.text || '';
}

function renderCanvas() {
    const canvas = document.getElementById('canvas');
    if (!canvas) return;
    Array.from(canvas.children).forEach(c => { if (c.id !== 'svg-lines') c.remove(); });

    nodes.forEach(node => {
        const cfg = BLOCK_TYPES[node.type] || BLOCK_TYPES.message;
        const el = document.createElement('div');
        el.className = `node ${node.id === selectedId ? 'active' : ''}`;
        el.id = `node-${node.id}`;
        el.style.left = node.x + 'px';
        el.style.top = node.y + 'px';
        el.style.borderTop = `4px solid ${cfg.color}`;

        const del = node.type !== 'start' ? `<span class="node-del" onclick="delNode('${node.id}', event)" style="cursor:pointer; color:#94a3b8; padding:2px 4px;">✕</span>` : '';
        const outputs = getOutputsForNode(node);

        const outputsHtml = outputs.map((label, idx) => {
            const isConn = connectingFrom && connectingFrom.nodeId === node.id && connectingFrom.portIndex === idx;
            return `
                <div class="node-btn-row">
                    <span>${escapeHtml(label)}</span>
                    <div class="port out port-btn ${isConn ? 'connecting' : ''}" data-port="${idx}"></div>
                </div>
            `;
        }).join('');

        el.innerHTML = `
            ${cfg.hasIn ? `<div class="port in" title="Вход"></div>` : ''}
            <div class="node-header">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(node.title)}</span>
                <span class="node-badge">${cfg.label.split(' ')[0]}</span>
                ${del}
            </div>
            <div class="node-body">
                <div style="white-space: pre-wrap; font-size: 12px; color: #475569; margin-bottom: 6px;">${escapeHtml(getNodePreviewText(node))}</div>
                <div class="node-btns">${outputsHtml}</div>
            </div>
        `;

        const startDrag = (cx, cy) => {
            selectedId = node.id;
            dragMoved = false;
            document.querySelectorAll('.node').forEach(n => n.classList.remove('active'));
            el.classList.add('active');
            renderInspector();
            isDragging = true;
            dragNode = node;
            const rect = el.getBoundingClientRect();
            offset.x = cx - rect.left;
            offset.y = cy - rect.top;
        };

        el.addEventListener('mousedown', e => {
            if (!e.target.closest('.port') && !e.target.closest('.node-del')) startDrag(e.clientX, e.clientY);
        });
        el.addEventListener('touchstart', e => {
            if (!e.target.closest('.port') && !e.target.closest('.node-del')) startDrag(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });

        el.querySelectorAll('.port.out').forEach(outP => {
            const pIdx = parseInt(outP.dataset.port, 10) || 0;
            outP.onmousedown = e => startConnecting(node.id, pIdx, e);
            outP.ontouchstart = e => startConnecting(node.id, pIdx, e);
        });

        const inP = el.querySelector('.port.in');
        if (inP) {
            inP.onmouseup = e => finishConnecting(node.id, e);
            inP.ontouchend = e => finishConnecting(node.id, e);
            inP.onclick = e => finishConnecting(node.id, e);
        }

        canvas.appendChild(el);
    });
    drawLines();
}

function drawLines() {
    const svg = document.getElementById('svg-lines');
    if (!svg) return;
    svg.innerHTML = '';
    const canvasEl = document.getElementById('canvas');
    const cRect = canvasEl.getBoundingClientRect();

    svg.setAttribute('width', Math.max(canvasEl.scrollWidth, 2000));
    svg.setAttribute('height', Math.max(canvasEl.scrollHeight, 2000));

    connections.forEach((c, idx) => {
        const pIdx = c.portIndex || 0;
        const f = document.querySelector(`#node-${c.from} .port.out[data-port="${pIdx}"]`) || document.querySelector(`#node-${c.from} .port.out`);
        const t = document.querySelector(`#node-${c.to} .port.in`);
        if (!f || !t) return;

        const r1 = f.getBoundingClientRect(), r2 = t.getBoundingClientRect();
        const x1 = r1.left + r1.width / 2 - cRect.left + canvasEl.scrollLeft;
        const y1 = r1.top + r1.height / 2 - cRect.top + canvasEl.scrollTop;
        const x2 = r2.left + r2.width / 2 - cRect.left + canvasEl.scrollLeft;
        const y2 = r2.top + r2.height / 2 - cRect.top + canvasEl.scrollTop;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const dx = Math.max(45, Math.abs(x2 - x1) * 0.5);
        path.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`);
        path.setAttribute('stroke', '#6366f1');
        path.setAttribute('stroke-width', '3');
        path.setAttribute('fill', 'none');
        path.style.cursor = 'pointer';
        path.style.pointerEvents = 'stroke';
        path.onclick = () => {
            if (confirm('Удалить эту связь?')) {
                connections.splice(idx, 1);
                saveFlow();
                drawLines();
            }
        };
        svg.appendChild(path);
    });
}

const handleMove = (cx, cy) => {
    const canvasEl = document.getElementById('canvas');
    if (isDragging && dragNode) {
        dragMoved = true;
        const rect = canvasEl.getBoundingClientRect();
        dragNode.x = Math.max(10, cx - rect.left - offset.x + canvasEl.scrollLeft);
        dragNode.y = Math.max(10, cy - rect.top - offset.y + canvasEl.scrollTop);
        const el = document.getElementById(`node-${dragNode.id}`);
        if (el) { el.style.left = dragNode.x + 'px'; el.style.top = dragNode.y + 'px'; }
        drawLines();
    } else if (isPanning) {
        canvasEl.scrollLeft = panStart.scrollLeft - (cx - panStart.x);
        canvasEl.scrollTop = panStart.scrollTop - (cy - panStart.y);
    }
};

const handleEnd = () => {
    if (isDragging) {
        if (!dragMoved && window.innerWidth <= 768) {
            document.getElementById('inspector').classList.add('active');
        }
        isDragging = false;
        dragNode = null;
        saveFlow();
    }
    isPanning = false;
};

document.addEventListener('mousemove', e => handleMove(e.clientX, e.clientY));
document.addEventListener('touchmove', e => {
    if (isDragging || isPanning) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
        if (e.cancelable) e.preventDefault();
    }
}, { passive: false });

document.addEventListener('mouseup', handleEnd);
document.addEventListener('touchend', handleEnd);

function renderInspector() {
    const node = nodes.find(n => n.id === selectedId);
    document.getElementById('inspector-empty').style.display = node ? 'none' : 'block';
    document.getElementById('inspector-fields').style.display = node ? 'block' : 'none';
    if (!node) return;

    document.getElementById('edit-title').value = node.title || '';
    document.getElementById('edit-text').value = node.text || '';
    document.getElementById('edit-buttons').value = (node.buttons || []).join(', ');

    const btnInput = document.getElementById('edit-buttons');
    if (btnInput && btnInput.parentElement) {
        const showBtns = ['start', 'message', 'input'].includes(node.type);
        btnInput.parentElement.style.display = showBtns ? 'block' : 'none';
    }

    document.getElementById('field-var-wrap').style.display = ['input', 'variable'].includes(node.type) ? 'block' : 'none';
    document.getElementById('edit-varname').value = node.varName || '';

    document.getElementById('field-varop-wrap').style.display = node.type === 'variable' ? 'block' : 'none';
    document.getElementById('edit-varop').value = node.varOp || 'set';

    document.getElementById('field-cond-wrap').style.display = node.type === 'condition' ? 'block' : 'none';
    document.getElementById('edit-condop').value = node.condOp || 'eq';
    document.getElementById('edit-condval').value = node.condValue || '';

    document.getElementById('field-stars-wrap').style.display = node.type === 'stars' ? 'block' : 'none';
    document.getElementById('edit-stars').value = node.starsAmount || 50;

    document.getElementById('field-action-wrap').style.display = node.type === 'action' ? 'block' : 'none';
    document.getElementById('edit-actiontype').value = node.actionType || 'notify_owner';

    document.getElementById('field-url-wrap').style.display = ['start', 'message'].includes(node.type) ? 'block' : 'none';
    document.getElementById('edit-urlbtn').value = node.urlButton || '';
}

function updateNode() {
    const node = nodes.find(n => n.id === selectedId);
    if (!node) return;
    node.title = document.getElementById('edit-title').value;
    node.text = document.getElementById('edit-text').value;
    node.buttons = document.getElementById('edit-buttons').value.split(',').map(s => s.trim()).filter(Boolean);

    node.varName = document.getElementById('edit-varname').value.trim();
    node.varOp = document.getElementById('edit-varop').value;
    node.condOp = document.getElementById('edit-condop').value;
    node.condValue = document.getElementById('edit-condval').value;
    node.starsAmount = parseInt(document.getElementById('edit-stars').value, 10) || 1;
    node.actionType = document.getElementById('edit-actiontype').value;
    node.urlButton = document.getElementById('edit-urlbtn').value.trim();

    renderCanvas();
}

function delNode(id, e) {
    e.stopPropagation();
    nodes = nodes.filter(n => n.id !== id);
    connections = connections.filter(c => c.from !== id && c.to !== id);
    if (selectedId === id) selectedId = null;
    renderCanvas();
    renderInspector();
}

function saveFlow() {
    if (!bot) return;
    bot.flow = { nodes, connections };
}

async function syncToCloud() {
    if (!bot) return toast('Бот не загружен', 'error');
    saveFlow();
    toast('⏳ Сохранение...');
    try {
        const r = await api(`/api/bots/${bot.id}`, {
            method: 'PUT',
            body: JSON.stringify({ flow: bot.flow }),
        });
        if (!r.ok) throw new Error(r.error || 'Ошибка');
        toast('✅ Бот обновлён в облаке!', 'success');
    } catch (e) { toast('❌ ' + e.message, 'error'); }
}
