/* Effetti e suoni, diversi per ogni premio. */
(function () {
  let ac, raf, parts = [];
  const cv = document.getElementById('fx'), cx = cv.getContext('2d');
  const colors = ['#a62b1f', '#1f5138', '#e8c184', '#c99a55', '#8a4b2a', '#e0533d'];
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function unlock() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ac = ac || new A();
    if (ac.state === 'suspended') ac.resume();
  }
  function tone(f, when, dur, type = 'triangle', vol = .18) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  }
  const jingles = {
    draw: [[660, 0], [880, .09]],
    ambo: [[523, 0], [659, .15]],
    terno: [[523, 0], [659, .13], [784, .26]],
    quaterna: [[523, 0], [659, .12], [784, .24], [1047, .36]],
    cinquina: [[784, 0], [784, .12], [784, .24], [1047, .4], [1319, .55]],
    tombola: [[523, 0], [659, .14], [784, .28], [1047, .42], [784, .6], [1047, .74], [1319, .9], [1568, 1.1]]
  };
  const sound = id => (jingles[id] || []).forEach(([f, w]) => tone(f, w, id === 'draw' ? .15 : .35));

  function add(n, x, y, shape, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * speed;
      parts.push({ x: x ?? Math.random() * innerWidth, y: y ?? -20 - Math.random() * innerHeight * .4, shape,
        vx: x == null ? (Math.random() - .5) * 2 : Math.cos(a) * v, vy: x == null ? 2 + Math.random() * speed : Math.sin(a) * v - 2,
        r: 5 + Math.random() * 7, a: a, c: colors[i % colors.length], life: x == null ? 260 : 90 });
    }
    if (!raf) raf = requestAnimationFrame(step);
  }
  function step() {
    cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(p => --p.life > 0 && p.y < innerHeight + 30);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += .08; p.a += .08;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; cx.beginPath();
      if (p.shape === 'bean') cx.ellipse(0, 0, p.r, p.r * 1.45, 0, 0, 7);
      else if (p.shape === 'star') for (let i = 0; i < 10; i++) { const r = i % 2 ? p.r * .5 : p.r * 1.3, t = i * Math.PI / 5; cx.lineTo(Math.cos(t) * r, Math.sin(t) * r); }
      else if (p.shape === 'dot') cx.arc(0, 0, p.r * .55, 0, 7);
      else cx.rect(-p.r / 2, -p.r, p.r, p.r * 1.8);
      cx.fill(); cx.restore();
    }
    raf = parts.length ? requestAnimationFrame(step) : (cx.clearRect(0, 0, cv.width, cv.height), 0);
  }
  const boom = delay => setTimeout(() => add(70, innerWidth * (.2 + Math.random() * .6), innerHeight * (.15 + Math.random() * .4), 'dot', 8), delay);

  function prize(id, quiet) {
    if (!quiet) sound(id);
    if (navigator.vibrate) navigator.vibrate(id === 'tombola' ? [200, 80, 200, 80, 500] : 150);
    if (reduced()) return;
    cv.width = innerWidth; cv.height = innerHeight;
    if (id === 'ambo') add(45, null, null, 'bean', 3);
    if (id === 'terno') add(80, null, null, 'star', 3);
    if (id === 'quaterna') add(180, null, null, 'paper', 4);
    if (id === 'cinquina') [0, 350, 700, 1100].forEach(boom);
    if (id === 'tombola') { add(200, null, null, 'paper', 4); add(60, null, null, 'bean', 3); for (let i = 0; i < 10; i++) boom(i * 400); }
  }
  const clear = () => { parts = []; cx.clearRect(0, 0, cv.width, cv.height); };
  addEventListener("resize", clear);
  const click = () => tone(300 + Math.random() * 500, 0, .05, 'square', .03);
  window.FX = { unlock, sound, prize, clear, click };
})();
