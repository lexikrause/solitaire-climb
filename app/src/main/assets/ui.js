(function () {
  const K = Klondike, KEY = 'solitaire-climb-v1';
  const SUIT = ['\u2660', '\u2665', '\u2666', '\u2663'].map(c => c + '\uFE0E');
  const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const $ = s => document.querySelector(s);
  const table = $('#table');
  let save, L, els = new Map(), busy = false;

  try { save = JSON.parse(localStorage.getItem(KEY)); } catch (e) { save = null; }
  if (!save || !save.game) save = { wins: 0, surface: 0, game: K.deal(1), history: [], counted: false };
  const store = () => localStorage.setItem(KEY, JSON.stringify(save));

  function layout() {
    const W = innerWidth, H = innerHeight, gap = Math.max(3, Math.floor(W * .012));
    const cw = Math.floor(Math.min((W - gap * 8) / 7, H * .11, 110)), ch = Math.floor(cw * 1.45);
    const x0 = Math.floor((W - cw * 7 - gap * 6) / 2), top = 46;
    L = { W, H, cw, ch, gap, x: c => x0 + c * (cw + gap), top, tab: top + ch + 14, bottom: H - 68 };
  }

  function cardEl(c) {
    const id = c.s + '-' + c.r;
    let el = els.get(id);
    if (!el) {
      el = document.createElement('div');
      el.innerHTML = `<span class="rank">${RANK[c.r]}</span><span class="suit">${SUIT[c.s]}</span><span class="big">${SUIT[c.s]}</span>`;
      table.appendChild(el);
      els.set(id, el);
    }
    el.className = 'card' + (K.RED(c.s) ? ' red' : '') + (c.up ? '' : ' down');
    el.style.width = L.cw + 'px'; el.style.height = L.ch + 'px';
    el.querySelector('.rank').style.fontSize = L.cw * .38 + 'px';
    el.querySelector('.suit').style.fontSize = L.cw * .34 + 'px';
    el.querySelector('.big').style.fontSize = L.cw * .62 + 'px';
    return el;
  }

  function place(c, x, y, z, from, index) {
    const el = cardEl(c);
    el.style.transform = `translate(${x}px,${y}px)`;
    el.style.zIndex = z;
    el.pos = { x, y, z, from, index };
  }

  function slot(x, y, text, stock) {
    const d = document.createElement('div');
    d.className = 'slot'; d.textContent = text || '';
    Object.assign(d.style, { left: x + 'px', top: y + 'px', width: L.cw + 'px', height: L.ch + 'px' });
    if (stock) d.dataset.stock = '1';
    table.appendChild(d);
  }

  function render() {
    const g = save.game;
    table.querySelectorAll('.slot').forEach(e => e.remove());
    slot(L.x(0), L.top, g.waste.length ? '\u21BB' : '', true);
    g.stock.forEach((c, i) => place(c, L.x(0), L.top, i + 1, { t: 'stock' }, i));
    const shown = g.draw === 3 ? 3 : 1, first = Math.max(0, g.waste.length - shown);
    g.waste.forEach((c, i) => place(c, L.x(1) + Math.max(0, i - first) * L.cw * .32, L.top, i + 1, { t: 'waste' }, i));
    g.found.forEach((f, p) => {
      slot(L.x(3 + p), L.top, 'A');
      f.forEach((c, i) => place(c, L.x(3 + p), L.top, i + 1, { t: 'found', i: p }, i));
    });
    g.tableau.forEach((col, p) => {
      slot(L.x(p), L.tab, 'K');
      const down = col.filter(c => !c.up).length, up = col.length - down;
      let dy = L.ch * .16, uy = L.ch * .34;
      const room = L.bottom - L.tab - L.ch, need = down * dy + Math.max(0, up - 1) * uy;
      if (need > room && need > 0) { dy *= room / need; uy *= room / need; }
      let y = L.tab;
      col.forEach((c, i) => { place(c, L.x(p), y, i + 1, { t: 'tab', i: p }, i); y += c.up ? uy : dy; });
    });
    hud();
  }

  function hud() {
    const have = K.unlockedCount(save.wins), s = SURFACES[save.surface];
    $('#place').textContent = s.name;
    $('#progress').textContent = have === K.SURFACE_COUNT ? `Wins ${save.wins}` :
      `Wins ${save.wins} \u00B7 next table in ${have * K.WINS_PER_SURFACE - save.wins}`;
    $('#undo').disabled = !save.history.length || K.isWon(save.game);
    $('#mode').textContent = 'Draw ' + save.game.draw;
    $('#finish').hidden = !K.canAutoFinish(save.game);
  }

  const paint = () => paintSurface($('#surface'), save.surface, innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));

  function apply(next) {
    if (!next) return false;
    save.history.push(save.game);
    if (save.history.length > 200) save.history.shift();
    save.game = next;
    store(); render(); checkWin();
    return true;
  }

  function checkWin() {
    if (!K.isWon(save.game) || save.counted) return;
    const before = K.unlockedCount(save.wins);
    save.counted = true; save.wins++;
    const after = K.unlockedCount(save.wins);
    if (after > before) save.surface = after - 1;
    store(); hud();
    if (after > before) { paint(); modal('You climbed higher!', `${SURFACES[save.surface].name}: ${SURFACES[save.surface].note}`, [['Deal here', newGame]]); }
    else modal('You won!', 'Another deal?', [['New deal', newGame]]);
  }

  function newGame(draw) {
    save.game = K.deal(typeof draw === 'number' ? draw : save.game.draw);
    save.history = []; save.counted = false;
    closeModal(); store(); render();
  }

  function modal(title, text, buttons) {
    $('#modal h2').textContent = title;
    $('#modal p').textContent = text;
    const list = $('#modal .list');
    list.textContent = '';
    for (const [label, fn, opts = {}] of buttons) {
      const b = document.createElement('button');
      b.textContent = label; b.onclick = fn; b.disabled = !!opts.disabled;
      if (opts.on) b.className = 'on';
      list.appendChild(b);
    }
    $('#modal').hidden = false;
  }
  function closeModal() { $('#modal').hidden = true; }
  $('#modal .close').onclick = closeModal;

  $('#new').onclick = () => { if (!busy) newGame(); };
  $('#undo').onclick = () => { if (!busy && save.history.length) { save.game = save.history.pop(); store(); render(); } };
  $('#mode').onclick = () => {
    const d = save.game.draw === 1 ? 3 : 1;
    modal(`Switch to draw ${d}?`, 'This starts a new deal.', [[`Deal draw ${d}`, () => newGame(d)]]);
  };
  $('#climb').onclick = () => {
    const have = K.unlockedCount(save.wins);
    modal('The climb', `${K.WINS_PER_SURFACE} wins open each new table.`, SURFACES.map((s, i) => [
      i < have ? s.name : `Locked \u2013 ${i * K.WINS_PER_SURFACE} wins`,
      () => { save.surface = i; store(); paint(); hud(); closeModal(); },
      { disabled: i >= have, on: i === save.surface },
    ]).reverse());
  };
  $('#finish').onclick = () => {
    if (busy) return;
    busy = true;
    const step = () => {
      if (!K.isWon(save.game) && apply(K.autoStep(save.game)) && !K.isWon(save.game)) setTimeout(step, 80);
      else busy = false;
    };
    step();
  };

  // Tap a card to send it to its best spot, or drag it yourself.
  let drag = null;
  table.addEventListener('pointerdown', e => {
    if (busy || drag) return;
    const el = e.target.closest('.card');
    if (e.target.dataset.stock || (el && el.pos.from.t === 'stock')) { apply(K.drawStock(save.game)); return; }
    if (!el) return;
    const { from, index } = el.pos, src = K.pile(save.game, from);
    if (!src[index].up || (from.t !== 'tab' && index !== src.length - 1)) return;
    const cards = src.slice(index).map(cardEl);
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, from, index, cards, moved: false };
    table.setPointerCapture(e.pointerId);
  });
  table.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true;
    drag.cards.forEach((el, k) => {
      el.classList.add('drag');
      el.style.zIndex = 1000 + k;
      el.style.transform = `translate(${el.pos.x + dx}px,${el.pos.y + dy}px)`;
    });
  });
  function release(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.cards.forEach(el => el.classList.remove('drag'));
    let next = null;
    if (!cancelled && !d.moved) {
      const to = K.bestMove(save.game, d.from, d.index);
      if (to) next = K.move(save.game, d.from, d.index, to);
    } else if (!cancelled) {
      const p = d.cards[0].pos;
      const cx = p.x + e.clientX - d.sx + L.cw / 2, cy = p.y + e.clientY - d.sy + L.ch / 2;
      const col = Math.round((cx - L.x(0) - L.cw / 2) / (L.cw + L.gap));
      const to = cy < L.tab - 7 ? { t: 'found', i: col - 3 } : { t: 'tab', i: col };
      if (to.i >= 0 && to.i < (to.t === 'found' ? 4 : 7)) next = K.move(save.game, d.from, d.index, to);
    }
    if (!apply(next)) render();
  }
  table.addEventListener('pointerup', e => release(e, false));
  table.addEventListener('pointercancel', e => release(e, true));

  addEventListener('resize', () => { layout(); paint(); render(); });
  layout(); paint(); render(); checkWin();
})();
