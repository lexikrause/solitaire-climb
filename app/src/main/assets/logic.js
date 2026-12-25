// Klondike rules. No DOM here, so Node can test it.
(function (root) {
  const RED = s => s === 1 || s === 2;          // 0 spades, 1 hearts, 2 diamonds, 3 clubs
  const WINS_PER_SURFACE = 3, SURFACE_COUNT = 5;

  // Small seeded generator, so a seed always means the same deal.
  const seeded = a => () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  // True if a loaded game is whole. A damaged save must never crash the app.
  function valid(g) {
    try {
      const all = [...g.stock, ...g.waste, ...g.found.flat(), ...g.tableau.flat()];
      return g.found.length === 4 && g.tableau.length === 7 && (g.draw === 1 || g.draw === 3) &&
        all.length === 52 && all.every(c => [0, 1, 2, 3].includes(c.s) && c.r >= 1 && c.r <= 13 && typeof c.up === 'boolean') &&
        new Set(all.map(c => c.s * 13 + c.r)).size === 52;
    } catch (e) { return false; }
  }

  // One character per card, so 200 undo steps stay small enough to save on every move.
  function pack(g) {
    const piles = [g.stock, g.waste, ...g.found, ...g.tableau];
    return [g.draw, g.moves, ...piles.map(p => p.map(c => String.fromCharCode(65 + c.s * 13 + c.r - 1 + (c.up ? 52 : 0))).join(''))].join(' ');
  }
  function unpack(text) {
    const [draw, moves, ...p] = text.split(' ');
    const [stock, waste, ...rest] = p.map(s => [...s].map(ch => {
      const n = ch.charCodeAt(0) - 65;
      return { s: (n % 52) / 13 | 0, r: n % 13 + 1, up: n >= 52 };
    }));
    return { stock, waste, found: rest.slice(0, 4), tableau: rest.slice(4), draw: +draw, moves: +moves };
  }

  function deal(draw = 1, rand = Math.random) {
    const deck = [];
    for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r, up: false });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const tableau = [];
    for (let c = 0; c < 7; c++) {
      tableau.push(deck.splice(0, c + 1));
      tableau[c][c].up = true;
    }
    return { stock: deck, waste: [], found: [[], [], [], []], tableau, draw, moves: 0 };
  }

  const clone = s => JSON.parse(JSON.stringify(s));
  const pile = (s, p) => p.t === 'waste' ? s.waste : p.t === 'found' ? s.found[p.i] : s.tableau[p.i];

  // from: {t:'waste'|'found'|'tab', i}, index: first card moved, to: {t:'found'|'tab', i}
  function canMove(s, from, index, to) {
    const src = pile(s, from), card = src[index];
    if (!card || !card.up) return false;
    if (from.t !== 'tab' && index !== src.length - 1) return false;
    if (from.t === to.t && from.i === to.i) return false;
    const dst = pile(s, to), top = dst[dst.length - 1];
    if (to.t === 'found') {
      if (index !== src.length - 1) return false;
      return top ? top.s === card.s && card.r === top.r + 1 : card.r === 1;
    }
    if (to.t === 'tab') return top ? top.up && RED(top.s) !== RED(card.s) && card.r === top.r - 1 : card.r === 13;
    return false;
  }

  function move(s, from, index, to) {
    if (!canMove(s, from, index, to)) return null;
    const n = clone(s), src = pile(n, from);
    pile(n, to).push(...src.splice(index));
    if (from.t === 'tab' && src.length) src[src.length - 1].up = true;
    n.moves++;
    return n;
  }

  function drawStock(s) {
    if (!s.stock.length && !s.waste.length) return null;
    const n = clone(s);
    if (n.stock.length) {
      for (let k = 0; k < n.draw && n.stock.length; k++) n.waste.push(Object.assign(n.stock.pop(), { up: true }));
    } else {
      n.stock = n.waste.reverse().map(c => Object.assign(c, { up: false }));
      n.waste = [];
    }
    n.moves++;
    return n;
  }

  // Where a tapped card should go: foundation first, then a useful tableau column.
  function bestMove(s, from, index) {
    for (let i = 0; i < 4; i++) if (canMove(s, from, index, { t: 'found', i })) return { t: 'found', i };
    const card = pile(s, from)[index];
    const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => !s.tableau[a].length - !s.tableau[b].length);
    for (const i of order) {
      if (from.t === 'tab' && index === 0 && card.r === 13 && !s.tableau[i].length) continue;
      if (canMove(s, from, index, { t: 'tab', i })) return { t: 'tab', i };
    }
    return null;
  }

  const isWon = s => s.found.every(f => f.length === 13);
  const canAutoFinish = s => !isWon(s) && s.tableau.every(c => c.every(x => x.up)) &&
    (s.draw === 1 || (!s.stock.length && !s.waste.length));

  function autoStep(s) {
    const sources = s.tableau.map((_, i) => ({ t: 'tab', i })).concat({ t: 'waste' });
    for (const from of sources) {
      const src = pile(s, from);
      if (!src.length) continue;
      for (let i = 0; i < 4; i++) {
        const n = move(s, from, src.length - 1, { t: 'found', i });
        if (n) return n;
      }
    }
    return drawStock(s);
  }

  const unlockedCount = wins => Math.min(SURFACE_COUNT, 1 + Math.floor(wins / WINS_PER_SURFACE));

  const api = { deal, canMove, move, drawStock, bestMove, isWon, canAutoFinish, autoStep, unlockedCount,
    pile, RED, seeded, valid, pack, unpack, WINS_PER_SURFACE, SURFACE_COUNT };
  if (typeof module !== 'undefined') module.exports = api; else root.Klondike = api;
})(this);
