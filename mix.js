/* Animazione dell'estrazione: i bussolotti si mescolano e ne esce uno. */
(function () {
  const W = 336, H = 360, CX = 168, CY = 196, R = 150, MID = 118, MIX = 2000, OUT = 700, HOLD = 600;
  const box = document.getElementById('mix'), cv = box.querySelector('canvas'), x = cv.getContext('2d');
  let P, raf = 0, timer = 0;

  function piece(px, py, ang, s, n) {
    x.save(); x.translate(px, py); x.rotate(ang); x.scale(s, s);
    x.fillStyle = '#c99a55'; x.beginPath(); x.arc(0, 3, 19, 0, 7); x.fill();
    x.fillStyle = '#e8c184'; x.beginPath(); x.arc(0, 0, 19, 0, 7); x.fill();
    x.strokeStyle = '#8a4b2a'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, 14, 0, 7); x.stroke();
    x.fillStyle = '#3a1d12'; x.font = '17px Alfa,serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(n, 0, 1); x.restore();
  }
  function step(shake) {
    for (const p of P) {
      if (shake) { p.vx += (Math.random() - .5) * 3.4 - (p.y - CY - 50) * .004; p.vy += (Math.random() - .5) * 3.4 - (p.y - CY) * .003; p.va += (Math.random() - .5) * .08; }
      p.vy += .45; p.vx *= .96; p.vy *= .96; p.va *= .95; p.x += p.vx; p.y += p.vy; p.a += p.va;
      const dx = p.x - CX, dy = p.y - CY, d = Math.hypot(dx, dy), m = R - 22;
      if (d > m) {
        const nx = dx / d, ny = dy / d, dot = p.vx * nx + p.vy * ny;
        p.x = CX + nx * m; p.y = CY + ny * m;
        if (dot > 0) { p.vx -= 1.6 * dot * nx; p.vy -= 1.6 * dot * ny; }
      }
      if (p.y < CY - 60) { p.y = CY - 60; p.vy = Math.abs(p.vy) * .5; }
    }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const A = P[i], B = P[j], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1;
      if (d >= 34) continue;
      const o = (34 - d) / 2, nx = dx / d, ny = dy / d;
      A.x -= nx * o; A.y -= ny * o; B.x += nx * o; B.y += ny * o;
      A.vx -= nx * o * .3; A.vy -= ny * o * .3; B.vx += nx * o * .3; B.vy += ny * o * .3;
    }
  }
  function draw(out, num, from) {
    x.clearRect(0, 0, W, H);
    for (const [c, r] of [['#a62b1f', R + 8], ['#7d1f16', R - 2]]) { x.fillStyle = c; x.beginPath(); x.arc(CX, CY, r, -.42, Math.PI + .42); x.fill(); }
    for (const p of P) piece(p.x, p.y, p.a, 1, p.n);
    if (!from) return;
    const e = 1 - Math.pow(1 - out, 3);
    x.globalAlpha = .6 * e; x.fillStyle = '#f3e7cf'; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    piece(from.x + (CX - from.x) * e, from.y + (MID - from.y) * e - Math.sin(out * Math.PI) * 60, (1 - e) * 9, 1 + e * 3.3, num);
  }
  function stop() {
    cancelAnimationFrame(raf); clearTimeout(timer); box.hidden = true;
  }
  /* left = numeri ancora nel sacchetto, compreso quello uscito (num) */
  function play(num, left, click, done) {
    stop();
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const others = left.filter(n => n !== num).sort(() => Math.random() - .5).slice(0, 55);
    P = others.concat(num).map(n => {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * (R - 22);
      return { x: CX + Math.cos(a) * r, y: CY + Math.abs(Math.sin(a)) * r * .8, vx: 0, vy: 0, a: Math.random() * 6.28, va: 0, n };
    });
    for (let i = 0; i < 60; i++) step(false);
    box.hidden = false;
    let from = null, frame = 0;
    const t0 = performance.now();
    const loop = now => {
      const el = now - t0, mixing = el < MIX;
      step(mixing);
      if (mixing) { if (++frame % 4 === 0) click(); draw(0); }
      else {
        const p = P[P.length - 1];
        if (!from) { from = { x: p.x, y: p.y }; P.pop(); }
        draw(Math.min(1, (el - MIX) / OUT), num, from);
      }
      if (el < MIX + OUT) raf = requestAnimationFrame(loop);
    };
    draw(0);
    raf = requestAnimationFrame(loop);
    timer = setTimeout(() => { stop(); done(); }, MIX + OUT + HOLD);   // finisce anche se l'animazione si ferma
  }
  window.Mix = { play, stop };
})();
