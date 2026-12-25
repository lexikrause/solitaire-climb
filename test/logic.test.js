const test = require('node:test');
const assert = require('node:assert');
const K = require('../app/src/main/assets/logic.js');

const seeded = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
const all = g => [...g.stock, ...g.waste, ...g.found.flat(), ...g.tableau.flat()];
const card = (s, r, up = true) => ({ s, r, up });
const empty = () => ({ stock: [], waste: [], found: [[], [], [], []], tableau: [[], [], [], [], [], [], []], draw: 1, moves: 0 });

test('deal uses 52 different cards with one face up per column', () => {
  const g = K.deal(1, seeded(5));
  assert.equal(new Set(all(g).map(c => c.s + '-' + c.r)).size, 52);
  assert.equal(g.stock.length, 24);
  g.tableau.forEach((col, i) => assert.deepEqual(col.map(c => c.up), [...Array(i).fill(false), true]));
});

test('tableau needs alternating colours, going down; only kings fill gaps', () => {
  const g = empty();
  g.tableau[0] = [card(0, 8)];
  g.waste = [card(1, 7)];
  assert.ok(K.canMove(g, { t: 'waste' }, 0, { t: 'tab', i: 0 }));
  g.waste = [card(3, 7)];
  assert.ok(!K.canMove(g, { t: 'waste' }, 0, { t: 'tab', i: 0 }));
  assert.ok(!K.canMove(g, { t: 'waste' }, 0, { t: 'tab', i: 1 }));
  g.waste = [card(3, 13)];
  assert.ok(K.canMove(g, { t: 'waste' }, 0, { t: 'tab', i: 1 }));
});

test('moving a run flips the card beneath and leaves the old state alone', () => {
  const g = empty();
  g.tableau[0] = [card(2, 2, false), card(1, 7), card(0, 6)];
  g.tableau[1] = [card(3, 8)];
  const n = K.move(g, { t: 'tab', i: 0 }, 1, { t: 'tab', i: 1 });
  assert.equal(n.tableau[1].length, 3);
  assert.ok(n.tableau[0][0].up);
  assert.equal(g.tableau[0].length, 3);
});

test('draw three, then recycle restores the stock order', () => {
  let g = K.deal(3, seeded(9));
  const start = JSON.stringify(g.stock);
  for (let i = 0; i < 8; i++) g = K.drawStock(g);
  assert.equal(g.waste.length, 24);
  assert.equal(JSON.stringify(K.drawStock(g).stock), start);
});

test('auto finish wins from an all face-up table', () => {
  for (const draw of [1, 3]) {
    let g = empty();
    g.draw = draw;
    for (let s = 0; s < 4; s++) for (let r = 13; r >= 1; r--) g.tableau[s].push(card(s, r));
    assert.ok(K.canAutoFinish(g));
    for (let i = 0; i < 52; i++) g = K.autoStep(g);
    assert.ok(K.isWon(g));
  }
});

test('three wins open each table, up to five', () => {
  assert.deepEqual([0, 2, 3, 6, 12, 99].map(K.unlockedCount), [1, 1, 2, 3, 5, 5]);
});

test('a packed game unpacks to the same game', () => {
  let g = K.deal(3, K.seeded(4));
  for (let i = 0; i < 5; i++) g = K.drawStock(g);
  assert.deepEqual(K.unpack(K.pack(g)), g);
  assert.ok(K.pack(g).length < 100);
});

test('damaged saves are rejected', () => {
  assert.ok(K.valid(K.deal(3, K.seeded(1))));
  for (const bad of [null, {}, { stock: [] }, Object.assign(K.deal(1), { stock: [] })]) assert.ok(!K.valid(bad));
});

test('following only the hints wins the deal', () => {
  const DEALS = require('../app/src/main/assets/deals.js');
  const { hinter } = require('../app/src/main/assets/solver.js');
  for (const draw of [1, 3]) for (const seed of DEALS[draw].slice(0, 5)) {
    const hint = hinter(K);
    let g = K.deal(draw, K.seeded(seed));
    for (let steps = 0; !K.isWon(g); steps++) {
      assert.ok(steps < 1000, 'hints went in circles');
      const m = hint(g).move;
      g = m.taps ? K.drawStock(g) : K.move(g, m.from, m.index, m.to);
      assert.ok(g);
    }
  }
});

test('the listed deals really are winnable, replayed through the game rules', () => {
  const DEALS = require('../app/src/main/assets/deals.js');
  const { solve } = require('../app/src/main/assets/solver.js');
  for (const draw of [1, 3]) for (const seed of DEALS[draw].filter((_, i) => i % 40 === 0)) {
    let g = K.deal(draw, K.seeded(seed));
    for (const m of solve(g, 30000).moves) {
      for (let t = 0; t < (m.taps || 0); t++) g = K.drawStock(g);
      const index = m.from.t === 'tab' ? m.index : K.pile(g, m.from).length - 1;
      g = K.move(g, m.from, index, m.to);
      assert.ok(g, `illegal solver move in draw ${draw} deal ${seed}`);
    }
    assert.ok(K.isWon(g));
  }
});
