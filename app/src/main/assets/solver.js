// A Klondike solver: depth-first search over the real position. Powers the hints
// and picked the winnable deals in deals.js. Cards are numbers: suit * 13 + rank - 1.
(function (root) {
  const suit = c => (c / 13) | 0, rank = c => c % 13 + 1, red = c => suit(c) === 1 || suit(c) === 2;
  const fits = (c, col) => col.length ? (red(col[col.length - 1]) !== red(c) && rank(col[col.length - 1]) === rank(c) + 1) : rank(c) === 13;

  // The stock and waste as one ring: D in draw order, k = how many of D are in the waste.
  function reach(D, k, draw) {
    const out = [], seen = new Set();
    let at = k;
    for (let taps = 0; D.length; taps++) {
      if (at > 0 && !seen.has('c' + at)) { seen.add('c' + at); out.push({ k: at, taps }); }
      at = at === D.length ? 0 : Math.min(at + draw, D.length);
      if (seen.has(at)) break;
      seen.add(at);
    }
    return out;
  }

  function encode(g) {
    const n = c => c.s * 13 + c.r - 1;
    const f = [0, 0, 0, 0], slot = [null, null, null, null];
    g.found.forEach((p, i) => { if (p.length) { f[p[0].s] = p.length; slot[p[0].s] = i; } });
    for (let s = 0; s < 4; s++) if (slot[s] === null) slot[s] = [0, 1, 2, 3].find(i => !slot.includes(i));
    return {
      t: g.tableau.map(col => col.map(n)), down: g.tableau.map(col => col.filter(c => !c.up).length), f,
      D: g.waste.map(n).concat(g.stock.map(n).reverse()), k: g.waste.length, draw: g.draw, slot,
    };
  }

  function children(p) {
    const out = [], need = c => p.f[suit(c)] === rank(c) - 1;
    const copy = () => ({ t: p.t.slice(), down: p.down.slice(), f: p.f.slice(), D: p.D, k: p.k, draw: p.draw, slot: p.slot });
    const lift = (n, i, from) => {
      n.t[i] = p.t[i].slice(0, from);
      if (from && from <= n.down[i]) n.down[i] = from - 1;
    };
    const add = (pri, move, n) => out.push({ pri, move, n });
    const empty = p.t.findIndex(c => !c.length);

    for (let i = 0; i < 7; i++) {
      const col = p.t[i];
      if (!col.length) continue;
      const c = col[col.length - 1];
      if (need(c)) {
        const n = copy(); lift(n, i, col.length - 1); n.f[suit(c)]++;
        add(90, { from: { t: 'tab', i }, index: col.length - 1, to: { t: 'found', i: p.slot[suit(c)] } }, n);
        // An ace or two, or a card nothing can need, always goes up.
        const other = red(c) ? Math.min(p.f[0], p.f[3]) : Math.min(p.f[1], p.f[2]);
        if (rank(c) <= 2 || rank(c) <= other + 1) return [out.pop()];
      }
    }
    for (let i = 0; i < 7; i++) {
      const col = p.t[i];
      for (let a = p.down[i]; a < col.length; a++) {
        const c = col[a], flips = a === p.down[i] && a > 0, clears = a === 0;
        // Part of a run only moves to free a card that can go up.
        if (a > p.down[i] && !need(col[a - 1])) continue;
        for (let j = 0; j < 7; j++) {
          if (j === i || !fits(c, p.t[j])) continue;
          if (!p.t[j].length && (clears || j !== empty)) continue;
          const n = copy(); lift(n, i, a); n.t[j] = p.t[j].concat(col.slice(a));
          add(flips ? 80 + n.down[i] : clears ? 40 : 30, { from: { t: 'tab', i }, index: a, to: { t: 'tab', i: j } }, n);
        }
      }
    }
    for (const { k, taps } of reach(p.D, p.k, p.draw)) {
      const c = p.D[k - 1];
      const take = () => { const n = copy(); n.D = p.D.slice(0, k - 1).concat(p.D.slice(k)); n.k = k - 1; return n; };
      if (need(c)) { const n = take(); n.f[suit(c)]++; add(70 - taps / 9, { taps, from: { t: 'waste' }, to: { t: 'found', i: p.slot[suit(c)] } }, n); }
      for (let j = 0; j < 7; j++) {
        if (!fits(c, p.t[j]) || (!p.t[j].length && j !== empty)) continue;
        const n = take(); n.t[j] = p.t[j].concat(c);
        add(50 - taps / 9, { taps, from: { t: 'waste' }, to: { t: 'tab', i: j } }, n);
      }
    }
    for (let s = 0; s < 4; s++) {
      if (p.f[s] < 3) continue;
      const c = s * 13 + p.f[s] - 1;
      for (let j = 0; j < 7; j++) {
        if (!p.t[j].length || !fits(c, p.t[j])) continue;
        const n = copy(); n.f[s]--; n.t[j] = p.t[j].concat(c);
        add(5, { from: { t: 'found', i: p.slot[s] }, to: { t: 'tab', i: j } }, n);
      }
    }
    return out.sort((a, b) => b.pri - a.pri);
  }

  const key = p => p.t.map((c, i) => p.down[i] + ':' + String.fromCharCode(...c.map(x => x + 48))).sort().join('|') +
    '|' + String.fromCharCode(...p.D.map(x => x + 48)) + (p.draw === 3 ? '/' + p.k : '');

  // Returns {moves} when a win is found, else {moves: null, gaveUp}.
  function solve(game, limit = 20000) {
    const seen = new Set(), moves = [];
    let nodes = 0, gaveUp = false;
    function go(p, depth) {
      if (p.f[0] + p.f[1] + p.f[2] + p.f[3] === 52) return true;
      if (++nodes > limit || depth > 400) { gaveUp = true; return false; }
      const k = key(p);
      if (seen.has(k)) return false;
      seen.add(k);
      for (const c of children(p)) {
        moves.push(c.move);
        if (go(c.n, depth + 1)) return true;
        moves.pop();
        if (nodes > limit) return false;
      }
      return false;
    }
    return go(encode(game), 0) ? { moves } : { moves: null, gaveUp };
  }

  // Hints keep to one winning line. Solving afresh each time can find a different
  // line that starts by undoing the last move, and the player goes in circles.
  function hinter(K) {
    const line = new Map();
    const at = g => JSON.stringify([g.draw, g.stock, g.waste, g.tableau, g.found]);
    return function hint(game, limit = 30000) {
      const known = line.get(at(game));
      if (known) return { move: known };
      const result = solve(game, limit);
      if (!result.moves) return { move: null, gaveUp: result.gaveUp };
      line.clear();
      let g = game;
      for (const m of result.moves) {
        for (let t = m.taps || 0; t > 0; t--) { line.set(at(g), Object.assign({}, m, { taps: t })); g = K.drawStock(g); }
        const move = Object.assign({}, m, { taps: 0, index: m.from.t === 'tab' ? m.index : K.pile(g, m.from).length - 1 });
        line.set(at(g), move);
        g = K.move(g, m.from, move.index, m.to);
      }
      return { move: line.get(at(game)) || null };
    };
  }

  const api = { solve, hinter };
  if (typeof module !== 'undefined') module.exports = api; else root.Solver = api;
})(this);
