// Plays listed deals by following Hint only, as the app computes it. Usage: node tools/hint-player.js [deals]
const K = require('../app/src/main/assets/logic.js');
const { hinter } = require('../app/src/main/assets/solver.js');
const DEALS = require('../app/src/main/assets/deals.js');
const N = +process.argv[2] || 100;
for (const draw of [1, 3]) {
  let won = 0, circles = 0, lost = 0, slowest = 0;
  for (const seed of DEALS[draw].slice(0, N)) {
    let g = K.deal(draw, K.seeded(seed));
    const seen = new Set(), hint = hinter(K);
    while (!K.isWon(g)) {
      const at = JSON.stringify([g.stock, g.waste, g.tableau, g.found]);
      if (seen.has(at)) { circles++; break; }
      seen.add(at);
      const t = process.hrtime.bigint();
      const m = hint(g).move;
      slowest = Math.max(slowest, Number(process.hrtime.bigint() - t) / 1e6);
      if (!m) { lost++; break; }
      g = m.taps ? K.drawStock(g) : K.move(g, m.from, m.index, m.to);
    }
    if (K.isWon(g)) won++;
  }
  console.log(`draw ${draw}: ${won}/${N} won by hints, ${circles} went in circles, ${lost} lost the line, slowest hint ${slowest.toFixed(0)} ms`);
}
