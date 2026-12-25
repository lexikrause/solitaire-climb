// The five tables of the climb, each painted from above on a canvas.
(function () {
  let seed = 1;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

  const fill = (g, c) => { g.fillStyle = c; g.fill(); };
  const oval = (g, x, y, rx, ry, c, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); fill(g, c); };
  const disc = (g, x, y, r, c) => oval(g, x, y, r, r, c);
  const ring = (g, x, y, r, c, w) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const glow = (g, x, y, r, c) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
    rect(g, x - r, y - r, r * 2, r * 2, gr);
  };
  const coin = (g, x, y, r) => {
    disc(g, x + 2, y + 3, r, 'rgba(0,0,0,.35)');
    disc(g, x, y, r, `hsl(${rnd(38, 48)},75%,${rnd(42, 58)}%)`);
    ring(g, x, y, r * .7, 'rgba(255,240,170,.6)', Math.max(1, r * .12));
  };
  const planks = (g, W, H, hue, light, width) => {
    for (let x = 0; x < W; x += width) {
      rect(g, x, 0, width, H, `hsl(${hue},42%,${light + rnd(-3, 3)}%)`);
      for (let i = 0; i < 26; i++) rect(g, x + rnd(3, width - 3), rnd(0, H), 1.5, rnd(20, 110), 'rgba(0,0,0,.14)');
      rect(g, x, 0, 2, H, 'rgba(0,0,0,.45)');
    }
  };

  const SURFACES = [
    { name: "Tavern Barrel", note: "Every climb starts with a game on a barrel lid.", paint(g, W, H) {
      planks(g, W, H, 22, 13, 54);
      const x = W / 2, y = H * .5, r = Math.min(W * .72, H * .48);
      disc(g, x + 8, y + 14, r, 'rgba(0,0,0,.5)');
      disc(g, x, y, r, '#80522c');
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.translate(x - r, y - r);
      planks(g, r * 2, r * 2, 27, 30, r / 3.5); g.restore();
      ring(g, x, y, r - 8, '#3b3d40', 16); ring(g, x, y, r - 17, 'rgba(255,255,255,.12)', 2);
      for (let a = 0; a < 6.2; a += Math.PI / 6) disc(g, x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8), 4, '#a9adb0');
      for (let i = 0; i < 4; i++) ring(g, rnd(W * .2, W * .8), rnd(H * .6, H * .85), rnd(20, 34), 'rgba(40,18,5,.35)', 5);
      for (let i = 0; i < 6; i++) coin(g, rnd(W * .06, W * .34), rnd(H * .82, H * .92), 13);
      const mx = W * .83, my = H * .86;
      ring(g, mx - 36, my, 18, '#5e3a1c', 10);
      disc(g, mx, my, 36, '#6b4322'); disc(g, mx, my, 29, '#e8d9b0');
      for (let i = 0; i < 14; i++) disc(g, mx + rnd(-18, 18), my + rnd(-18, 18), rnd(4, 9), '#fff6dc');
    } },
    { name: "Wizard's Desk", note: "Ink, candle wax and a circle that hums.", paint(g, W, H) {
      planks(g, W, H, 345, 14, 90);
      g.save(); g.translate(W / 2, H / 2); g.rotate(-.03);
      rect(g, -W * .46, -H * .39, W * .92, H * .8, '#b9a577');
      for (let i = 0; i < 90; i++) disc(g, rnd(-W * .43, W * .43), rnd(-H * .36, H * .38), rnd(2, 16), 'rgba(110,75,30,.09)');
      g.restore();
      const x = W / 2, y = H * .66, r = W * .34;
      for (const k of [1, .86, .5]) ring(g, x, y, r * k, 'rgba(75,35,110,.45)', 2);
      g.beginPath();
      for (let i = 0; i <= 5; i++) { const a = i * 4 * Math.PI / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r * .86, y + Math.sin(a) * r * .86); }
      g.strokeStyle = 'rgba(75,35,110,.4)'; g.lineWidth = 2; g.stroke();
      const cx = W * .13, cy = H * .89;
      glow(g, cx, cy, W * .55, 'rgba(255,170,60,.4)');
      disc(g, cx, cy, 30, '#8b7032'); disc(g, cx, cy, 19, '#f1e6c8'); oval(g, cx, cy - 3, 6, 11, '#ffb52e'); oval(g, cx, cy - 1, 3, 6, '#fff3b0');
      disc(g, W * .84, H * .88, 27, '#1d1b2c'); disc(g, W * .84, H * .88, 15, '#06060c');
      g.save(); g.translate(W * .7, H * .91); g.rotate(-.5);
      oval(g, 0, 0, 62, 11, '#e9e4f5'); rect(g, -70, -1, 140, 2, '#8b86a0'); g.restore();
    } },
    { name: "Dragon's Hoard", note: "Deal quietly. The owner is asleep.", paint(g, W, H) {
      rect(g, 0, 0, W, H, '#2a1704');
      for (let i = 0; i < W * H / 420; i++) coin(g, rnd(0, W), rnd(0, H), rnd(10, 19));
      rect(g, 0, 0, W, H, 'rgba(20,6,0,.35)');
      g.beginPath(); g.roundRect(W * .03, H * .08, W * .94, H * .72, 26); fill(g, 'rgba(96,10,22,.9)');
      g.strokeStyle = '#d5a73c'; g.lineWidth = 4; g.stroke();
      for (let i = 0; i < 14; i++) {
        const x = rnd(20, W - 20), y = rnd(H * .82, H * .98), r = rnd(9, 17), h = [0, 140, 210, 285][Math.floor(rnd(0, 4))];
        g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .8, y); g.lineTo(x, y + r); g.lineTo(x - r * .8, y); g.closePath(); fill(g, `hsl(${h},75%,45%)`);
        disc(g, x - r * .2, y - r * .3, r * .18, 'rgba(255,255,255,.85)');
      }
      glow(g, W, 0, W * .8, 'rgba(255,90,20,.35)');
    } },
    { name: "Cloud Top", note: "Above the weather. Hold on to your cards.", paint(g, W, H) {
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#2f6fbd'); sky.addColorStop(1, '#8cc6ee');
      rect(g, 0, 0, W, H, sky);
      for (let i = 0; i < 10; i++) oval(g, rnd(0, W), rnd(0, H), rnd(25, 70), rnd(14, 35), 'rgba(58,120,80,.3)', rnd(0, 3));
      const puffs = [];
      for (let i = 0; i < 90; i++) { const a = rnd(0, 7), d = Math.sqrt(rnd()); puffs.push([W / 2 + Math.cos(a) * d * W * .46, H * .5 + Math.sin(a) * d * H * .4, rnd(34, 68)]); }
      for (const [x, y, r] of puffs) disc(g, x + 10, y + 18, r, 'rgba(30,70,120,.12)');
      for (const [x, y, r] of puffs) disc(g, x, y, r, '#dbe9f6');
      for (const [x, y, r] of puffs) disc(g, x - r * .12, y - r * .16, r * .72, '#f4f9ff');
    } },
    { name: "Moon Rock", note: "The top of the climb. Mind the low gravity.", paint(g, W, H) {
      rect(g, 0, 0, W, H, '#05060f');
      for (let i = 0; i < 220; i++) disc(g, rnd(0, W), rnd(0, H), rnd(.4, 1.6), '#fff');
      const x = W / 2, y = H * .58, rx = W * .72, ry = H * .5;
      oval(g, x, y, rx, ry, '#777a84');
      g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.clip();
      for (let i = 0; i < 500; i++) disc(g, rnd(0, W), rnd(0, H), rnd(1, 3), rnd() > .5 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.2)');
      for (let i = 0; i < 16; i++) { const cx = rnd(0, W), cy = rnd(H * .2, H), r = rnd(10, 42);
        disc(g, cx, cy, r, '#62656f'); disc(g, cx + r * .15, cy + r * .18, r * .78, '#70737d'); ring(g, cx, cy, r, 'rgba(255,255,255,.22)', 3); }
      g.restore();
      const ex = W * .9, ey = H * .06;
      glow(g, ex, ey, 80, 'rgba(90,160,255,.55)'); disc(g, ex, ey, 36, '#2b74d6');
      oval(g, ex - 9, ey - 6, 16, 11, '#3fa45b', .6); oval(g, ex + 13, ey + 14, 11, 8, '#3fa45b'); oval(g, ex, ey - 22, 18, 5, 'rgba(255,255,255,.8)');
    } },
  ];

  window.SURFACES = SURFACES;
  window.paintSurface = function (canvas, index, W, H, dpr) {
    canvas.width = W * dpr; canvas.height = H * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed = 1000 + index * 77;
    SURFACES[index].paint(g, W, H);
  };
})();
