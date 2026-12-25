// Plays the game in a phone-sized browser and saves screenshots. Usage: node tools/screens.js <outdir>
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');

(async () => {
  const out = process.argv[2] || 'shots';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../app/src/main/assets/index.html'));
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('solitaire-climb-v1')));

  await page.mouse.click(30, 80); // stock
  assert.equal((await saved()).game.waste.length, 1, 'tapping the stock draws');
  await page.click('#undo');
  assert.equal((await saved()).game.waste.length, 0, 'undo works');

  for (let i = 0; i < 5; i++) {
    await page.evaluate(i => {
      const s = JSON.parse(localStorage.getItem('solitaire-climb-v1'));
      s.wins = 12; s.surface = i;
      localStorage.setItem('solitaire-climb-v1', JSON.stringify(s));
    }, i);
    await page.reload();
    await page.screenshot({ path: `${out}/table-${i + 1}.png` });
  }

  // One card short of winning: drag it home and check the win unlocks a table.
  await page.evaluate(() => {
    const found = [0, 1, 2, 3].map(s => Array.from({ length: 13 }, (_, k) => ({ s, r: k + 1, up: true })));
    const king = found[0].pop();
    const game = { stock: [], waste: [], found, tableau: [[king], [], [], [], [], [], []], draw: 1, moves: 0 };
    localStorage.setItem('solitaire-climb-v1', JSON.stringify({ wins: 2, surface: 0, game, history: [], counted: false }));
  });
  await page.reload();
  const from = await page.evaluate(() => {
    const r = [...document.querySelectorAll('.card')].find(c => c.pos.from.t === 'tab').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + 10 };
  });
  const to = await page.evaluate(() => {
    const r = [...document.querySelectorAll('.slot')].filter(s => s.textContent === 'A')[0].getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + 10 };
  });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
  await page.screenshot({ path: `${out}/party.png` });
  await page.locator('#party').click(); // skip the celebration
  const after = await saved();
  assert.equal(after.wins, 3, 'dragging the last card wins');
  assert.equal(after.surface, 1, 'third win opens the second table');
  await page.screenshot({ path: `${out}/win.png` });

  assert.deepEqual(errors, []);
  await browser.close();
  console.log('browser checks passed');
})();
