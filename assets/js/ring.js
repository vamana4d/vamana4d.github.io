/* Hero ring: the film scenes stand on a circle seen from slightly above. The front film is large and plays;
   the others are small and grow as they turn to the front. Drag / swipe (1:1, with momentum), click, buttons,
   dots, arrow keys or a horizontal trackpad swipe turn it. All motion is time-based (smooth damp), so it is
   equally soft at 60 Hz and 120 Hz, and only transform / opacity change per frame. */
(() => {
  const root = document.querySelector('[data-ring]');
  if (!root) return;
  const stage = root.querySelector('.ring-stage'), ring = root.querySelector('.hring');
  const cards = [...ring.querySelectorAll('.ring-card')], N = cards.length, step = 360 / N;
  const dims = cards.map((c) => { const d = document.createElement('span'); d.className = 'ring-dim'; c.appendChild(d); return d; });
  const vids = cards.map((c) => c.querySelector('video'));
  const dots = [...root.querySelectorAll('[data-ring-dot]')], credit = root.querySelector('[data-ring-credit]');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mod = (a, n) => ((a % n) + n) % n;

  let W = 1, R = 1;          // front card width and ring radius (px), read only on resize
  let rot = 0, vel = 0;      // ring angle (deg) and its velocity (deg/s) for the smooth damp
  let target = 0, dragging = false, active = -1, inView = true, raf = 0, last = 0;
  const SMOOTH = 0.42;       // seconds to (almost) reach the target: larger = softer

  // Unity-style SmoothDamp: critically damped, no overshoot, frame-rate independent
  const smoothDamp = (cur, tgt, dt) => {
    const omega = 2 / SMOOTH, x = omega * dt, exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = cur - tgt, temp = (vel + omega * change) * dt;
    vel = (vel - omega * temp) * exp;
    let out = tgt + (change + temp) * exp;
    if ((tgt - cur > 0) === (out > tgt)) { out = tgt; vel = 0; }
    return out;
  };

  const setActive = (i) => {
    if (i === active) return;
    active = i;
    cards.forEach((c, j) => { c.classList.toggle('is-front', j === i); c.setAttribute('aria-hidden', j === i ? 'false' : 'true'); });
    dots.forEach((dt, j) => dt.setAttribute('aria-selected', j === i ? 'true' : 'false'));
    if (credit) credit.textContent = cards[i].dataset.credit;
    vids.forEach((v, j) => { if (j !== i && !v.paused) v.pause(); });
    const v = vids[i]; if (!v.src) { v.preload = 'auto'; v.src = v.dataset.ringSrc; }
    if (inView) v.play().catch(() => {});
  };

  const paint = () => {
    for (let i = 0; i < N; i++) {
      const a = (i * step + rot) * Math.PI / 180, cz = Math.cos(a), d = (cz + 1) / 2;   // d: 1 front, 0 back
      const s = 0.26 + 0.74 * d * d * d;                       // size: 1 front, ~0.45 sides, ~0.26 back
      const x = R * Math.sin(a), y = -W * 0.4 * (1 - cz) / 2;
      const c = cards[i];
      c.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      c.style.zIndex = String(Math.round(d * 100));
      c.style.opacity = (0.45 + 0.55 * d ** 1.4).toFixed(3);
      dims[i].style.opacity = (0.62 * (1 - d) ** 1.1).toFixed(3);
    }
    setActive(mod(Math.round(-rot / step), N));
  };

  const frame = (t) => {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 1 / 60); last = t;
    if (!dragging) {
      rot = smoothDamp(rot, target, dt);
      if (Math.abs(target - rot) < 0.06 && Math.abs(vel) < 0.6) { rot = target; vel = 0; paint(); raf = 0; last = 0; return; }
    }
    paint();
    raf = requestAnimationFrame(frame);
  };
  const go = () => {
    if (still) { rot = target; vel = 0; paint(); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  };
  const to = (i) => { target = -i * step + Math.round((rot + i * step) / 360) * 360; go(); };   // shortest way round
  const by = (n) => { target = Math.round(target / step) * step - n * step; go(); };

  // ---- drag / swipe: follows the finger 1:1, then keeps its speed and settles on the nearest film
  const degPerPx = () => step / (W * 0.72);                   // dragging ~0.7 of a card turns one film
  let pid = null, x0 = 0, r0 = 0, moved = false, samples = [];
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pid = e.pointerId; x0 = e.clientX; r0 = rot; moved = false; dragging = true; vel = 0;
    samples = [[performance.now(), e.clientX]];
    stage.classList.add('grabbing');
    if (!raf && !still) { last = 0; raf = requestAnimationFrame(frame); }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pid) return;
    const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 5) { moved = true; try { stage.setPointerCapture(pid); } catch (_) {} }
    if (!moved) return;
    rot = r0 + dx * degPerPx();
    const t = performance.now(); samples.push([t, e.clientX]);
    while (samples.length > 2 && t - samples[0][0] > 90) samples.shift();   // velocity over the last ~90 ms
    if (still) paint();
  });
  const release = (e) => {
    if (!dragging || (e && e.pointerId !== pid)) return;
    dragging = false; stage.classList.remove('grabbing');
    if (!moved) return;
    const [ta, xa] = samples[0], [tb, xb] = samples[samples.length - 1];
    const vpx = tb > ta ? (xb - xa) / (tb - ta) * 1000 : 0;   // px/s
    vel = vpx * degPerPx();                                    // hand the finger's speed to the ring
    const proj = rot + vel * 0.22;                             // where that speed would carry it
    const lim = 2 * step;                                      // a hard fling turns at most 2 films
    target = Math.round(Math.max(rot - lim, Math.min(rot + lim, proj)) / step) * step;
    go();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);

  // ---- click a card (not after a drag): bring it to the front
  cards.forEach((c, i) => c.addEventListener('click', () => { if (!moved && i !== active) to(i); }));
  root.querySelector('[data-ring-prev]').addEventListener('click', () => by(-1));
  root.querySelector('[data-ring-next]').addEventListener('click', () => by(1));
  dots.forEach((dt, i) => dt.addEventListener('click', () => to(i)));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { by(-1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { by(1); e.preventDefault(); }
  });
  // ---- horizontal trackpad swipe turns the ring; vertical scrolling still scrolls the page
  let acc = 0, wt = 0;
  stage.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    acc += e.deltaX; const t = performance.now();
    if (Math.abs(acc) > 50 && t - wt > 320) { by(acc > 0 ? 1 : -1); acc = 0; wt = t; }
  }, { passive: false });

  // ---- videos: every card gets its source up front (headers only), so a switch never waits; only the front plays
  // only the front film loads; the others show their poster and get their file when they turn to the front
  vids.forEach((v) => { v.preload = 'none'; });
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    const v = vids[active]; if (!v) return;
    if (inView) { if (!v.src) v.src = v.dataset.ringSrc; v.play().catch(() => {}); } else v.pause();
  }, { threshold: 0.15 }).observe(stage);

  const layout = () => {
    W = cards[0].offsetWidth || 1;
    // wide screens: the outer edges of the left/right films line up with the stage (= every section below);
    // narrow screens: the side films peek in from the screen edges
    const sw = stage.clientWidth || W, sSide = 0.26 + 0.74 * ((Math.cos(step * Math.PI / 180) + 1) / 2) ** 3;
    const fit = (sw / 2 - sSide * W / 2) / Math.sin(step * Math.PI / 180);
    R = sw > 1.5 * W ? fit : W * 0.86;
    stage.style.height = `${Math.round(W * 1.01)}px`;   // back films peak at the front film's top edge
    paint();
  };
  new ResizeObserver(layout).observe(stage);
  layout();
})();
