(function () {
  const K = Klondike, KEY = 'solitaire-climb-v1';
  const SUIT = ['\u2660', '\u2665', '\u2666', '\u2663'].map(c => c + '\uFE0E');
  const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const EMBLEM = { 11: '\u265E', 12: '\u265B', 13: '\u265A' };
  const HEADER = 48;
  const $ = s => document.querySelector(s);
  const table = $('#table');
  const els = new Map();
  const nextMove = Solver.hinter(K);
  let L, save, drag = null, finishing = null, party = null, toastTimer = null, painted = '';

  // ---------- saved state ----------
  const count = v => Number.isInteger(v) && v >= 0 ? v : 0;
  function freshGame(draw) {
    const list = DEALS[draw], seed = list[Math.floor(Math.random() * list.length)];
    return { game: K.deal(draw, K.seeded(seed)), seed };
  }
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* damaged: start again */ }
    s = s && typeof s === 'object' ? s : {};
    const wins = count(s.wins);
    const out = {
      wins, surface: Math.min(count(s.surface), K.unlockedCount(wins) - 1),
      played: Math.max(count(s.played), wins), streak: count(s.streak), best: count(s.best), longest: count(s.longest),
      sound: s.sound !== false, ms: count(s.ms), counted: !!s.counted, started: !!s.started,
    };
    if (K.valid(s.game)) {
      out.game = s.game; out.seed = s.seed;
      // Version 1 and 1.1 saved whole objects; later versions save packed strings.
      const unpack = h => { try { return typeof h === 'string' ? K.unpack(h) : h; } catch (e) { return null; } };
      out.history = Array.isArray(s.history) ? s.history.map(unpack).filter(K.valid) : [];
    } else Object.assign(out, freshGame(1), { history: [], counted: false, started: false, ms: 0 });
    return out;
  }
  const packed = new WeakMap();
  const pack = g => packed.get(g) || packed.set(g, K.pack(g)).get(g);
  function store() {
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.assign({}, save, { history: save.history.map(pack) })));
    } catch (e) { /* storage full */ }
  }
  const sound = (name, arg) => { if (save.sound) Sound.play(name, arg); };

  // ---------- drawing ----------
  function layout() {
    const W = innerWidth, H = innerHeight, gap = Math.max(3, Math.floor(W * .012));
    const cw = Math.max(20, Math.floor(Math.min((W - gap * 8) / 7, (H - 130) / 7.2, 110)));
    const ch = Math.floor(cw * 1.45);
    const x0 = Math.floor((W - cw * 7 - gap * 6) / 2), top = HEADER + 8;
    L = { W, H, cw, ch, gap, x: c => x0 + c * (cw + gap), top, tab: top + ch + 14, bottom: H - 68 };
  }

  function cardEl(c) {
    const id = c.s + '-' + c.r;
    let el = els.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'card down';
      el.innerHTML = `<span class="rank">${RANK[c.r]}</span><span class="suit">${SUIT[c.s]}</span>` +
        `<span class="big">${EMBLEM[c.r] ? EMBLEM[c.r] + '\uFE0E' : SUIT[c.s]}</span>`;
      table.appendChild(el);
      els.set(id, el);
    }
    return el;
  }

  function place(c, x, y, z, from, index, delay) {
    const el = cardEl(c), wasDown = el.classList.contains('down');
    el.className = 'card' + (K.RED(c.s) ? ' red' : '') + (c.r > 10 ? ' face' : '') + (c.up ? '' : ' down') +
      (c.up && wasDown && el.pos ? ' flip' : '');
    el.style.width = L.cw + 'px'; el.style.height = L.ch + 'px';
    el.children[0].style.fontSize = L.cw * .42 + 'px';
    el.children[1].style.fontSize = L.cw * .34 + 'px';
    el.children[2].style.fontSize = L.cw * (c.r > 10 ? .5 : .62) + 'px';
    el.style.transitionDelay = delay ? delay + 'ms' : '';
    el.style.transform = `translate(${x}px,${y}px)`;
    el.style.zIndex = z;
    el.pos = { x, y, z, from, index };
  }

  function slot(x, y, text, t, i) {
    const d = document.createElement('div');
    d.className = 'slot'; d.textContent = text;
    Object.assign(d.style, { left: x + 'px', top: y + 'px', width: L.cw + 'px', height: L.ch + 'px' });
    d.dataset.t = t; d.dataset.i = i;
    table.appendChild(d);
  }

  function render(dealing) {
    const g = save.game;
    table.querySelectorAll('.slot').forEach(e => e.remove());
    slot(L.x(0), L.top, g.waste.length ? '\u21BB' : '', 'stock', 0);
    g.stock.forEach((c, i) => place(c, L.x(0), L.top, i + 1, { t: 'stock' }, i));
    const first = Math.max(0, g.waste.length - (g.draw === 3 ? 3 : 1));
    g.waste.forEach((c, i) => place(c, L.x(1) + Math.max(0, i - first) * L.cw * .32, L.top, i + 1, { t: 'waste' }, i));
    g.found.forEach((f, p) => {
      slot(L.x(3 + p), L.top, 'A', 'found', p);
      f.forEach((c, i) => place(c, L.x(3 + p), L.top, i + 1, { t: 'found', i: p }, i));
    });
    g.tableau.forEach((col, p) => {
      slot(L.x(p), L.tab, 'K', 'tab', p);
      const down = col.filter(c => !c.up).length, up = col.length - down;
      let dy = L.ch * .18, uy = L.ch * .42;
      const room = Math.max(0, L.bottom - L.tab - L.ch), need = down * dy + Math.max(0, up - 1) * uy;
      if (need > room) { dy *= room / need; uy *= room / need; }
      let y = L.tab;
      col.forEach((c, i) => {
        place(c, L.x(p), y, i + 1, { t: 'tab', i: p }, i, dealing ? (i * 7 + p) * 14 : 0);
        y += c.up ? uy : dy;
      });
    });
    hud();
  }

  const clock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

  function hud() {
    const have = K.unlockedCount(save.wins), all = have === K.SURFACE_COUNT;
    $('#place').textContent = SURFACES[save.surface].name;
    $('#stats').textContent = `Draw ${save.game.draw} \u00B7 ${save.game.moves} moves \u00B7 ${clock(save.ms)}`;
    $('#progress span').textContent = all ? `Wins ${save.wins}` :
      `Wins ${save.wins} \u00B7 ${have * K.WINS_PER_SURFACE - save.wins} to next`;
    $('#progress i').style.width = (all ? 100 : (save.wins % K.WINS_PER_SURFACE) / K.WINS_PER_SURFACE * 100) + '%';
    $('#undo').disabled = !save.history.length || K.isWon(save.game);
    $('#hint').disabled = K.isWon(save.game);
    $('#finish').hidden = finishing !== null || !K.canAutoFinish(save.game);
  }

  // Android can report a window of zero size for a moment, when switching apps.
  const tooSmall = () => innerWidth < 100 || innerHeight < 100;

  function paint() {
    if (tooSmall()) return;
    const key = `${save.surface} ${innerWidth} ${innerHeight}`;
    if (key === painted) return;
    painted = key;
    document.body.dataset.t = save.surface;
    paintSurface($('#surface'), save.surface, innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
    const fx = $('#fx');
    fx.textContent = '';
    for (let n = 0; n < (save.surface === 3 ? 5 : 14); n++) {
      const i = document.createElement('i');
      i.style.left = (save.surface === 3 ? 0 : Math.random() * 100) + '%';
      i.style.top = (20 + Math.random() * 68) + '%';
      i.style.animationDelay = (-Math.random() * 30) + 's';
      fx.appendChild(i);
    }
  }

  // ---------- playing ----------
  // Anything that changes the table from outside a move goes through here first,
  // so a half-done drag or finish can never land on the wrong game.
  function interrupt() {
    if (drag) { drag.cards.forEach(el => el.classList.remove('drag')); drag = null; }
    clearTimeout(finishing); finishing = null;
    stopParty();
    $('#toast').hidden = true;
  }

  function soundFor(before, after) {
    const total = g => g.found.reduce((a, f) => a + f.length, 0);
    if (total(after) > total(before)) sound('found', Math.max(...after.found.map((f, i) => f.length > before.found[i].length ? f.length : 0)));
    else sound(after.stock.length !== before.stock.length ? 'draw' : 'place');
  }

  function apply(next) {
    if (!next) return false;
    if (!save.started) { save.started = true; save.played++; }
    soundFor(save.game, next);
    save.history.push(save.game);
    if (save.history.length > 200) save.history.shift();
    save.game = next;
    store(); render(); checkWin();
    return true;
  }

  function checkWin() {
    if (!K.isWon(save.game) || save.counted) return;
    interrupt();
    const before = K.unlockedCount(save.wins);
    save.counted = true; save.wins++; save.streak++;
    save.longest = Math.max(save.longest, save.streak);
    if (save.ms && (!save.best || save.ms < save.best)) save.best = save.ms;
    const after = K.unlockedCount(save.wins), climbed = after > before;
    if (climbed) save.surface = after - 1;
    store(); hud(); sound('win');
    celebrate(() => {
      if (!climbed) return modal('You won!', `${save.game.moves} moves in ${clock(save.ms)}\nWinning streak: ${save.streak}`, [['New deal', () => newGame()]]);
      paint(); render();
      modal('You climbed higher!', `${SURFACES[save.surface].name}\n${SURFACES[save.surface].note}`, [['Deal here', () => newGame()]]);
    });
  }

  // Cards leap off the foundations and bounce away. Tap to skip.
  function celebrate(done) {
    const cv = $('#party'), g = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight; cv.hidden = false;
    const flying = [];
    let frame = 0, raf = 0;
    const finish = () => { stopParty(); done(); };
    const step = () => {
      if (frame % 6 === 0 && frame < 150) {
        const p = (frame / 6) % 4, c = save.game.found[p][12 - Math.floor(frame / 24)];
        flying.push({ c, x: L.x(3 + p), y: L.top, vx: (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 3), vy: -2 - Math.random() * 4 });
      }
      for (const f of flying) {
        f.x += f.vx; f.y += f.vy; f.vy += .45;
        if (f.y > innerHeight - L.ch) { f.y = innerHeight - L.ch; f.vy *= -.82; }
        g.fillStyle = '#fffaf0'; g.strokeStyle = '#77705f';
        g.beginPath(); g.rect(f.x, f.y, L.cw, L.ch); g.fill(); g.stroke();
        g.fillStyle = K.RED(f.c.s) ? '#b81425' : '#15151c';
        g.font = `bold ${L.cw * .42}px serif`; g.fillText(RANK[f.c.r] + SUIT[f.c.s], f.x + 3, f.y + L.cw * .42);
      }
      if (++frame > 210) finish(); else raf = requestAnimationFrame(step);
    };
    party = { stop: () => cancelAnimationFrame(raf), skip: finish };
    raf = requestAnimationFrame(step);
  }
  function stopParty() {
    if (party) { party.stop(); party = null; }
    $('#party').hidden = true;
  }
  $('#party').addEventListener('pointerdown', () => party && party.skip());

  function newGame(draw) {
    interrupt(); closeModal();
    if (save.started && !save.counted) save.streak = 0;
    Object.assign(save, freshGame(draw || save.game.draw), { history: [], counted: false, started: false, ms: 0 });
    store(); paint();
    // Gather the deck on the stock, then deal it out.
    for (const el of els.values()) {
      el.className = 'card down'; el.pos = null;
      el.style.transition = 'none';
      el.style.transform = `translate(${L.x(0)}px,${L.top}px)`;
    }
    void table.offsetWidth;
    for (const el of els.values()) el.style.transition = '';
    render(true); sound('deal');
  }

  function toast(text) {
    const t = $('#toast');
    t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function hint() {
    interrupt();
    const g = save.game, result = nextMove(g);
    table.querySelectorAll('.glow').forEach(e => e.classList.remove('glow'));
    const glow = el => { if (el) { el.classList.add('glow'); setTimeout(() => el.classList.remove('glow'), 1600); } };
    const move = result.move;
    if (!move) {
      return toast(result.gaveUp ? "I can't find a winning line from here. Try Undo." : "This position can't be won. Undo or deal again.");
    }
    const slotEl = (t, i) => table.querySelector(`.slot[data-t="${t}"][data-i="${i}"]`);
    if (move.taps) {
      glow(g.stock.length ? cardEl(g.stock[g.stock.length - 1]) : slotEl('stock', 0));
      return toast('Turn the stock.');
    }
    const src = K.pile(g, move.from), dst = K.pile(g, move.to);
    glow(cardEl(src[move.index]));
    glow(dst.length ? cardEl(dst[dst.length - 1]) : slotEl(move.to.t, move.to.i));
  }

  // ---------- dialogs ----------
  function modal(title, text, buttons) {
    interrupt();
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

  function menu() {
    const d = save.game.draw === 1 ? 3 : 1;
    const rate = save.played ? Math.round(save.wins / save.played * 100) : 0;
    modal('Menu',
      `Deals played: ${save.played}\nWins: ${save.wins} (${Math.min(100, rate)}%)\nStreak: ${save.streak} \u00B7 Longest: ${save.longest}\n` +
      `Fastest win: ${save.best ? clock(save.best) : '\u2013'}\nEvery deal can be won.`, [
        [`New deal, draw ${d}`, () => newGame(d)],
        [`Sound: ${save.sound ? 'on' : 'off'}`, () => { save.sound = !save.sound; store(); menu(); }],
        ['Restart this deal', () => {
          interrupt(); closeModal();
          if (save.history.length) { save.game = save.history[0]; save.history = []; store(); render(); }
        }, { disabled: !save.history.length || save.counted }],
      ]);
  }

  $('#new').onclick = () => {
    if (save.started && !save.counted) modal('Deal again?', save.streak ? `This ends your streak of ${save.streak}.` : 'This deal will be left unfinished.', [['New deal', () => newGame()]]);
    else newGame();
  };
  $('#undo').onclick = () => {
    interrupt();
    if (!save.history.length || K.isWon(save.game)) return;
    save.game = save.history.pop();
    sound('place'); store(); render();
  };
  $('#hint').onclick = hint;
  $('#menu').onclick = menu;
  $('#climb').onclick = () => {
    const have = K.unlockedCount(save.wins);
    modal('The climb', `${K.WINS_PER_SURFACE} wins open each new table.`, SURFACES.map((s, i) => [
      i < have ? s.name : `Locked: ${i * K.WINS_PER_SURFACE} wins`,
      () => { save.surface = i; store(); paint(); hud(); closeModal(); },
      { disabled: i >= have, on: i === save.surface },
    ]).reverse());
  };
  $('#finish').onclick = () => {
    interrupt();
    const step = () => {
      finishing = null;
      if (!apply(K.autoStep(save.game)) || K.isWon(save.game)) return;
      finishing = setTimeout(step, 70);
      $('#finish').hidden = true;
    };
    step();
  };

  // ---------- touch: tap sends a card to its best spot, or drag it ----------
  table.addEventListener('pointerdown', e => {
    if (finishing !== null || drag) return;
    const el = e.target.closest('.card');
    if ((e.target.dataset.t === 'stock') || (el && el.pos.from.t === 'stock')) { apply(K.drawStock(save.game)); return; }
    if (!el) return;
    const { from, index } = el.pos, src = K.pile(save.game, from);
    if (!src[index].up || (from.t !== 'tab' && index !== src.length - 1)) return;
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, from, index, cards: src.slice(index).map(cardEl), moved: false };
    try { table.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  });
  table.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true;
    drag.cards.forEach((el, k) => {
      el.classList.add('drag');
      el.style.transitionDelay = '';
      el.style.zIndex = 1000 + k;
      el.style.transform = `translate(${el.pos.x + dx}px,${el.pos.y + dy}px)`;
    });
  });

  // A dropped card goes to the legal pile it overlaps most, so near misses still land.
  function dropTarget(d, x, y) {
    let best = null, area = 0;
    const piles = [0, 1, 2, 3].map(i => ({ t: 'found', i })).concat([0, 1, 2, 3, 4, 5, 6].map(i => ({ t: 'tab', i })));
    for (const to of piles) {
      if (!K.canMove(save.game, d.from, d.index, to)) continue;
      const pile = K.pile(save.game, to);
      const px = L.x(to.t === 'found' ? 3 + to.i : to.i);
      const py = to.t === 'found' ? L.top : pile.length ? cardEl(pile[pile.length - 1]).pos.y : L.tab;
      const a = Math.max(0, L.cw - Math.abs(px - x)) * Math.max(0, L.ch - Math.abs(py - y));
      if (a > area) { best = to; area = a; }
    }
    return best;
  }

  function release(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.cards.forEach(el => el.classList.remove('drag'));
    let to = null;
    if (!cancelled) {
      const p = d.cards[0].pos;
      to = d.moved ? dropTarget(d, p.x + e.clientX - d.sx, p.y + e.clientY - d.sy) : K.bestMove(save.game, d.from, d.index);
    }
    if (to && apply(K.move(save.game, d.from, d.index, to))) return;
    render();
    if (!cancelled) {
      sound('no');
      if (!d.moved) for (const el of d.cards) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    }
  }
  table.addEventListener('pointerup', e => release(e, false));
  table.addEventListener('pointercancel', e => release(e, true));

  // Android's back button: close what is open. Returns false when nothing was.
  window.goBack = () => {
    if (party) { party.skip(); return true; }
    if (!$('#modal').hidden) { closeModal(); return true; }
    return false;
  };

  setInterval(() => {
    if (document.hidden || !save.started || save.counted || !$('#modal').hidden) return;
    save.ms += 1000; store(); hud();
  }, 1000);

  addEventListener('resize', () => { if (tooSmall()) return; interrupt(); layout(); paint(); render(); });
  save = load(); store();
  layout(); paint(); render(); checkWin();
})();
