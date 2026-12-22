/* Hero ring: the film scenes stand on a 3D ring. Drag, swipe, arrow keys, buttons or a click turn it;
   it glides and snaps to the nearest film. Only the front film plays; the others show their poster. */
(() => {
  const root = document.querySelector('[data-ring]');
  if (!root) return;
  const stage = root.querySelector('.ring-stage'), ring = root.querySelector('.hring');
  const cards = [...ring.querySelectorAll('.ring-card')], N = cards.length, step = 360 / N;
  const dots = [...root.querySelectorAll('[data-ring-dot]')], credit = root.querySelector('[data-ring-credit]');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rot = 0, vel = 0, target = 0, dragging = false, active = -1, inView = true, raf = 0, r = 0;
  const mod = (a, n) => ((a % n) + n) % n;

  const layout = () => {
    const w = cards[0].offsetWidth || 1;
    r = w * 1.18;                                        // radius of the circle the cards stand on
    stage.style.height = `${Math.round(w * 1.24)}px`;   // room for the raised back cards
    paint();
  };

  const play = (i) => {
    cards.forEach((c, j) => {
      const v = c.querySelector('video');
      if (j === i) {
        if (!v.src) v.src = v.dataset.src;
        if (inView) v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    });
  };

  const setActive = (i) => {
    if (i === active) return;
    active = i;
    cards.forEach((c, j) => { c.classList.toggle('is-front', j === i); c.setAttribute('aria-hidden', j === i ? 'false' : 'true'); });
    dots.forEach((d, j) => d.setAttribute('aria-selected', j === i ? 'true' : 'false'));
    if (credit) credit.textContent = cards[i].dataset.credit;
    play(i);
  };

  const paint = () => {
    // cards face the viewer and sit on a circle seen from slightly above: back cards are farther, higher and darker
    const w = cards[0].offsetWidth || 1, lift = w * 0.17;
    cards.forEach((c, i) => {
      const a = (i * step + rot) * Math.PI / 180, cz = Math.cos(a), d = (cz + 1) / 2;   // d = 1 front, 0 back
      const x = r * Math.sin(a), z = r * (cz - 1), y = -lift * (1 - cz);
      c.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px)`;
      c.style.zIndex = String(Math.round(d * 100));
      c.style.opacity = (0.35 + 0.65 * d ** 1.3).toFixed(3);
      c.style.filter = `brightness(${(0.4 + 0.6 * d ** 1.2).toFixed(3)})`;
      c.style.pointerEvents = 'auto';
    });
    setActive(mod(Math.round(-rot / step), N));
  };

  const tick = () => {
    if (!dragging) {                                   // critically damped spring toward the target angle
      const k = 0.085, damp = 0.72;
      vel = vel * damp + (target - rot) * k;
      rot += vel;
      if (Math.abs(target - rot) < 0.02 && Math.abs(vel) < 0.02) { rot = target; vel = 0; paint(); raf = 0; return; }
    }
    paint();
    raf = requestAnimationFrame(tick);
  };
  const go = () => { if (still) { rot = target; vel = 0; paint(); return; } if (!raf) raf = requestAnimationFrame(tick); };
  const to = (i) => { target = -i * step + Math.round((rot + i * step) / 360) * 360; go(); };   // shortest way round
  const by = (n) => { target = Math.round(target / step) * step - n * step; go(); };

  // drag / swipe with a fling
  let x0 = 0, r0 = 0, lastX = 0, lastT = 0, v = 0, moved = false, pid = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true; moved = false; pid = e.pointerId;
    x0 = lastX = e.clientX; r0 = rot; lastT = performance.now(); v = 0;
    stage.classList.add('grabbing');
    if (!raf && !still) raf = requestAnimationFrame(tick);
  });
  addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pid) return;
    const dx = e.clientX - x0, w = cards[0].offsetWidth || 1;
    if (Math.abs(dx) > 4 && !moved) { moved = true; try { stage.setPointerCapture(pid); } catch (_) {} }
    rot = r0 + dx * (step / (w * 0.85));
    const t = performance.now();
    if (t > lastT) { v = (e.clientX - lastX) / (t - lastT); lastX = e.clientX; lastT = t; }
    if (still) paint();
  });
  const end = (e) => {
    if (!dragging || (e && e.pointerId !== pid)) return;
    dragging = false; stage.classList.remove('grabbing');
    const w = cards[0].offsetWidth || 1, fling = v * 260 * (step / (w * 0.85));
    target = Math.round((rot + fling) / step) * step;
    vel = 0; go();
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);

  // click a side card: bring it to the front (a drag never counts as a click)
  cards.forEach((c, i) => c.addEventListener('click', () => { if (!moved && i !== active) to(i); }));
  root.querySelector('[data-ring-prev]').addEventListener('click', () => by(-1));
  root.querySelector('[data-ring-next]').addEventListener('click', () => by(1));
  dots.forEach((d, i) => d.addEventListener('click', () => to(i)));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { by(-1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { by(1); e.preventDefault(); }
  });
  // horizontal scroll (trackpad) turns the ring; vertical scroll still scrolls the page
  let wheelAcc = 0, wheelT = 0;
  stage.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    wheelAcc += e.deltaX;
    const t = performance.now();
    if (Math.abs(wheelAcc) > 60 && t - wheelT > 260) { by(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; wheelT = t; }
  }, { passive: false });

  // play only while the hero is on screen
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    const vid = cards[active] && cards[active].querySelector('video');
    if (!vid) return;
    if (inView) { if (!vid.src) vid.src = vid.dataset.src; vid.play().catch(() => {}); } else vid.pause();
  }, { threshold: 0.2 }).observe(stage);

  const ro = new ResizeObserver(layout); ro.observe(stage);
  layout();
})();
