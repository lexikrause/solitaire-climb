// Sounds are synthesised, so the app ships no audio files.
(function () {
  let ctx = null;
  function tone(freq, at, length, volume, type = 'sine', end = freq) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(end, t + length);
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + length);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + length);
  }
  const SCALE = [0, 2, 4, 7, 9];
  const SOUNDS = {
    draw: () => tone(420, 0, .07, .12, 'triangle', 180),
    place: () => tone(230, 0, .08, .18, 'triangle', 110),
    // Foundation notes climb a pentatonic scale as the pile grows.
    found: r => { const f = 392 * Math.pow(2, (SCALE[(r - 1) % 5] + 12 * Math.floor((r - 1) / 5)) / 12); tone(f, 0, .25, .13); tone(f * 2, 0, .18, .04); },
    no: () => tone(150, 0, .12, .1, 'square', 120),
    deal: () => { for (let i = 0; i < 7; i++) tone(500 - i * 20, i * .045, .05, .07, 'triangle', 200); },
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * .11, .4, .12, 'triangle')),
  };
  window.Sound = {
    play(name, arg) {
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        SOUNDS[name](arg);
      } catch (e) { /* no audio is fine */ }
    },
  };
})();
