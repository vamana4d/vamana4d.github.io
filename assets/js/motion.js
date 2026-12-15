/* VAMANA4D supplementary: motion and control feel. Loaded after vamana.js. Everything is skipped under reduced motion. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  root.classList.add('js');
  if (!reduce) root.classList.add('motion');

  /* Hero entrance: one class after first paint drives a CSS stagger. */
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('loaded')));

  /* Reveal on scroll, once. Only elements below the fold are hidden first, so nothing visible ever blinks. */
  if (!reduce) {
    const items = $$('.sec h2, .sec > .wrap > .lede, .sec h3, .sec .block, .sec h3 + .lede');
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    items.forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('rv'); io.observe(el);
    });
  }

  /* Sliding indicator for segmented controls and the nav. */
  const groups = [
    ...$$('.tabs').map(g => [g, 'button[aria-selected="true"], button[aria-pressed="true"]']),
    ...$$('.rates').map(g => [g, 'button[aria-pressed="true"]']),
    ...$$('.bar nav').map(g => [g, 'a[aria-current]']),
  ];
  groups.forEach(([g, sel]) => {
    const ind = document.createElement('span'); ind.className = 'ind'; ind.setAttribute('aria-hidden', 'true');
    g.prepend(ind); g.classList.add('has-ind');
    let first = true;
    const place = () => {
      const b = $(sel, g);
      if (!b || !g.offsetWidth) { ind.style.opacity = '0'; return; }
      const x = b.offsetLeft, w = b.offsetWidth;
      if (first) ind.style.transition = 'none';
      ind.style.opacity = '1';
      ind.style.width = w + 'px'; ind.style.transform = `translateX(${x}px)`;
      ind.style.top = b.offsetTop + 'px'; ind.style.height = b.offsetHeight + 'px';
      if (first) { void ind.offsetWidth; ind.style.transition = ''; first = false; }
    };
    new MutationObserver(place).observe(g, { attributes: true, subtree: true, attributeFilter: ['aria-selected', 'aria-pressed', 'aria-current'] });
    new ResizeObserver(place).observe(g);
    if (g.tagName === 'NAV') g.addEventListener('scroll', place, { passive: true });
    place();
    document.fonts && document.fonts.ready.then(() => { first = true; place(); });
  });

  /* Wipe: drag state for the knob, and one gentle sweep the first time a slider is seen. */
  $$('[data-wipe]').forEach((w) => {
    let touched = false;
    const mark = () => { touched = true; w.classList.add('dragging'); };
    w.addEventListener('pointerdown', mark);
    addEventListener('pointerup', () => w.classList.remove('dragging'));
    w.addEventListener('keydown', () => { touched = true; });
    if (reduce) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || touched) return;
      io.disconnect();
      const keys = [[0, 50], [900, 40], [2100, 60], [3000, 50]];   // slow, small sweep
      const t0 = performance.now() + 600;
      const ease = (u) => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const step = (now) => {
        if (touched) return;
        const t = now - t0;
        if (t < 0) { requestAnimationFrame(step); return; }
        let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
        const [ta, va] = keys[i], [tb, vb] = keys[i + 1];
        const u = Math.min(1, Math.max(0, (t - ta) / (tb - ta)));
        w.style.setProperty('--wipe', (va + (vb - va) * ease(u)).toFixed(2) + '%');
        if (t < keys[keys.length - 1][0]) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 });
    io.observe(w);
  });

  /* Soft scroll for in-page links: ease in and out, time grows gently with distance. */
  if (!reduce) {
    root.style.scrollBehavior = 'auto';
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const id = a.getAttribute('href').slice(1); const el = id ? document.getElementById(id) : document.body; if (!el) return;
      e.preventDefault();
      const y0 = scrollY, y1 = Math.max(0, el.getBoundingClientRect().top + scrollY - (id ? 56 : 0) - (id === 'top' ? 9999 : 0));
      const d = Math.min(1300, 650 + Math.abs(y1 - y0) * 0.08), t0 = performance.now();
      const ease = (u) => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      let stop = false; const halt = () => { stop = true; };
      addEventListener('wheel', halt, { once: true, passive: true }); addEventListener('touchstart', halt, { once: true, passive: true });
      const f = (t) => { if (stop) return; const u = Math.min(1, (t - t0) / d); scrollTo(0, y0 + (y1 - y0) * ease(u)); if (u < 1) requestAnimationFrame(f); else history.replaceState(null, '', '#' + id); };
      requestAnimationFrame(f);
    });
  }

  /* Bitrate: clickable tick labels under the QP slider. */
  $$('.qp-range').forEach((r) => {
    const labels = JSON.parse(r.dataset.extra || '[]').map(x => (x.qplabel || '').replace('Uncompressed', 'Raw').replace('QP ', ''));
    if (!labels.length) return;
    const wrapEl = document.createElement('div'); wrapEl.className = 'qp-ticks';
    labels.forEach((l, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = l;
      b.setAttribute('aria-label', i === 0 ? 'Uncompressed' : 'QP ' + l);
      b.style.left = (i / (labels.length - 1) * 100) + '%';
      b.addEventListener('click', () => { r.value = String(i); r.dispatchEvent(new Event('input', { bubbles: true })); });
      wrapEl.appendChild(b);
    });
    const mark = () => $$('button', wrapEl).forEach((b, i) => b.classList.toggle('on', String(i) === r.value));
    r.addEventListener('input', mark);
    r.insertAdjacentElement('afterend', wrapEl);
    const field = document.createElement('div'); field.className = 'qp-field';
    r.before(field); field.append(r, wrapEl);
    mark();
    const out = r.closest('.qp') && $('.qp-out', r.closest('.qp'));
    if (out && !reduce) r.addEventListener('input', () => { out.classList.remove('tick'); void out.offsetWidth; out.classList.add('tick'); });
  });
})();
