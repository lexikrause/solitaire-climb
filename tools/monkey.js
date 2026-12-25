// Monkey test: random taps, drags, buttons, rotations, reloads and second fingers,
// checking after every step that the game is still sound.
// Usage: node tools/monkey.js [seeds] [steps]
const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../app/src/main/assets/index.html');
const SEEDS = +process.argv[2] || 8, STEPS = +process.argv[3] || 1500;

function check() {
  const raw = localStorage.getItem('solitaire-climb-v1');
  if (!raw) return null;
  let s; try { s = JSON.parse(raw); } catch (e) { return 'save is not JSON'; }
  const g = s && s.game;
  if (!g) return 'save has no game';
  const cards = [...g.stock, ...g.waste, ...g.found.flat(), ...g.tableau.flat()];
  if (cards.length !== 52 || new Set(cards.map(c => c.s + '-' + c.r)).size !== 52) return 'cards lost or doubled';
  const red = c => c.s === 1 || c.s === 2;
  for (const col of g.tableau) for (let i = 0; i < col.length; i++) {
    if (i === col.length - 1 && !col[i].up) return 'face-down card left on top';
    if (i && col[i - 1].up && !(col[i].up && col[i].r === col[i - 1].r - 1 && red(col[i]) !== red(col[i - 1]))) return 'illegal tableau run';
  }
  for (const f of g.found) if (f.some((c, i) => c.r !== i + 1 || c.s !== f[0].s)) return 'illegal foundation';
  if (document.querySelectorAll('.card').length !== 52) return 'wrong number of card elements';
  if (innerWidth >= 200 && innerHeight >= 300 && !document.querySelector('.card.drag') && !window.__held) for (const el of document.querySelectorAll('.card')) {
    const p = el.pos.from, pile = p.t === 'waste' ? g.waste : p.t === 'found' ? g.found[p.i] : p.t === 'tab' ? g.tableau[p.i] : g.stock;
    const c = pile[el.pos.index];
    if (!c || el.classList.contains('down') === c.up) return 'screen does not match the save';
    if (el.pos.x < -1 || el.pos.x + el.offsetWidth > innerWidth + 1) return `card off screen sideways x=${el.pos.x} w=${el.offsetWidth} W=${innerWidth} from=${p.t}`;
    if (el.pos.y + el.offsetHeight > innerHeight - 40) return 'card hidden under the buttons';
  }
  return null;
}

(async () => {
  const browser = await chromium.launch();
  const found = new Map();
  await Promise.all(Array.from({ length: SEEDS }, async (_, k) => {
    let n = k * 7919 + 17;
    const rnd = m => (n = (n * 16807) % 2147483647) % m;
    const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true });
    const trail = [];
    const note = what => { if (!found.has(what)) found.set(what, `seed ${k}: ${trail.slice(-6).join(' > ')}`); };
    page.on('pageerror', e => note('page error: ' + e.message));
    page.on('console', m => m.type() === 'error' && note('console: ' + m.text()));
    await page.goto(url);
    const point = () => page.evaluate(i => {
      const els = [...document.querySelectorAll('.card:not(.down), .slot')];
      if (!els.length) return { x: 10, y: 10 };
      const r = els[i % els.length].getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + 8 };
    }, rnd(1000));
    for (let step = 0; step < STEPS; step++) {
      const roll = rnd(100);
      let act;
      try {
        if (roll < 30) { act = 'tap card'; const p = await point(); await page.mouse.click(p.x, p.y); }
        else if (roll < 40) { act = 'tap stock'; await page.mouse.click(30, 80); }
        else if (roll < 62) {
          act = 'drag'; const a = await point(), b = await point();
          await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 3 }); await page.mouse.up();
        } else if (roll < 66) { act = 'tap anywhere'; const v = page.viewportSize(); await page.mouse.click(rnd(v.width), rnd(v.height)); }
        else if (roll < 88) {
          act = 'button'; act += ' ' + await page.evaluate(i => {
            const b = [...document.querySelectorAll('button')].filter(x => x.offsetParent && !x.disabled);
            if (!b.length) return '-';
            const x = b[i % b.length]; const t = x.textContent; x.click(); return t;
          }, rnd(1000));
        } else if (roll < 91) {
          act = 'second finger on a button mid-drag';
          const a = await point();
          await page.evaluate(() => window.__held = true);
          await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x + 20, a.y + 30);
          for (let j = 0; j < 2; j++) await page.evaluate(i => {
            const b = [...document.querySelectorAll('button')].filter(x => x.offsetParent && !x.disabled);
            if (b.length) b[i % b.length].click();
          }, rnd(1000));
          await page.mouse.up(); await page.evaluate(() => window.__held = false);
        } else if (roll < 94) {
          act = 'resize';
          const sizes = [[390, 780], [320, 560], [412, 915], [800, 1200], [600, 500], [1, 1], [360, 40]];
          const [width, height] = sizes[rnd(sizes.length)];
          await page.setViewportSize({ width, height });
          await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(30);
        } else if (roll < 96) { act = 'reload'; await page.reload(); }
        else if (roll < 98) {
          act = 'nearly won';
          await page.evaluate(([draw, wins]) => {
            const found = [0, 1, 2, 3].map(s => Array.from({ length: 10 }, (_, k) => ({ s, r: k + 1, up: true })));
            const c = (s, r) => ({ s, r, up: true });
            const tableau = [[c(0, 13), c(1, 12), c(0, 11)], [c(1, 13), c(0, 12), c(1, 11)], [c(2, 13), c(3, 12), c(2, 11)], [c(3, 13), c(2, 12), c(3, 11)], [], [], []];
            const save = JSON.parse(localStorage.getItem('solitaire-climb-v1') || '{}');
            Object.assign(save, { wins, surface: 0, game: { stock: [], waste: [], found, tableau, draw, moves: 1 }, history: [], counted: false });
            localStorage.setItem('solitaire-climb-v1', JSON.stringify(save));
          }, [rnd(2) ? 1 : 3, rnd(14)]);
          await page.reload();
        } else if (roll < 99) {
          act = 'damaged save';
          const junk = ['{', 'null', '{"game":{}}', '{"wins":"x","surface":99,"game":{"stock":[]}}'][rnd(4)];
          await page.evaluate(j => localStorage.setItem('solitaire-climb-v1', j), junk);
          await page.reload();
        } else { act = 'wait'; await page.waitForTimeout(300); }
        trail.push(act);
        const bad = await page.evaluate(check);
        if (bad) { note(bad); await page.evaluate(() => localStorage.clear()); await page.reload(); }
      } catch (e) { note('stuck: ' + e.message.split('\n')[0]); await page.reload(); }
    }
    await page.close();
  }));
  await browser.close();
  console.log(`${SEEDS * STEPS} actions, ${found.size} kinds of failure`);
  for (const [what, where] of found) console.log(`- ${what}\n    ${where}`);
  process.exitCode = found.size ? 1 : 0;
})();
