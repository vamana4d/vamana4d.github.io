/* VAMANA 4D supplementary: shared players. No dependencies. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Lazy load + play only while visible (keeps 100+ clips cheap). */
  const vis = new IntersectionObserver((es) => {
    for (const e of es) {
      const v = e.target;
      if (e.isIntersecting) {
        if (v.dataset.src && !v.src) { v.src = v.dataset.src; }
        if (!v.closest('[data-sync]') && v.dataset.autoplay !== 'off' && !v.dataset.userPaused && !reduceMotion) v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    }
  }, { rootMargin: '200px 0px' });
  const watch = (v) => { if (!v.controls) { v.muted = true; v.loop = true; } v.playsInline = true; vis.observe(v); };  // videos with native controls (explainer) keep their sound
  $$('video').forEach(watch);

  // a slider follows its video again as soon as the pointer lets go (focus alone must not stop it)
  const held = (el) => { if (el._held == null) { el._held = false; el.addEventListener('pointerdown', () => { el._held = true; }); ['pointerup', 'pointercancel'].forEach(e => addEventListener(e, () => { el._held = false; })); } return el._held; };

  /* Synced group: every <video> inside [data-sync] follows the first. */
  function syncGroup(g) {
    const vids = () => $$('video', g);
    const lead = () => vids()[0];
    const btn = $('[data-play]', g), bar = $('[data-scrub]', g), speed = $('[data-speed]', g), fc = $('[data-frame]', g);
    const fps = () => { const l = lead(); return (l && Number(l.dataset.fps)) || 15; };
    let wanted = !reduceMotion;
    const each = (f) => vids().forEach(f);
    const setBtn = () => { if (btn) { btn.setAttribute('aria-pressed', String(wanted)); btn.setAttribute('aria-label', wanted ? 'Pause' : 'Play'); } };
    // Speed ramps: playback eases down before a pause and up after a play (soft, never a hard stop).
    let ramp = 0;
    const rampTo = (to, ms, done) => {
      cancelAnimationFrame(ramp);
      const l = lead(); const from = l ? l.playbackRate : to;
      if (reduceMotion || ms <= 0) { each(v => (v.playbackRate = to)); done && done(); return; }
      const t0 = performance.now();
      const f = (n) => {
        const u = Math.min(1, (n - t0) / ms), e = 1 - Math.pow(1 - u, 3);
        const r = from + (to - from) * e; each(v => (v.playbackRate = Math.max(0.0625, r)));
        if (u < 1) ramp = requestAnimationFrame(f); else done && done();
      };
      ramp = requestAnimationFrame(f);
    };
    const rate = () => g._rate || 1;
    const play = (soft) => {
      wanted = true;
      if (soft && !reduceMotion) { each(v => (v.playbackRate = 0.2)); each(v => v.play().catch(() => {})); rampTo(rate(), 420); }
      else { each(v => { v.playbackRate = rate(); v.play().catch(() => {}); }); }
      setBtn();
    };
    const pause = (soft) => {
      wanted = false; setBtn();
      if (soft && !reduceMotion) rampTo(0.15, 260, () => { if (!wanted) { each(v => v.pause()); each(v => (v.playbackRate = rate())); } });
      else each(v => v.pause());
    };
    const glyph = (v, on) => {
      if (reduceMotion || !v) return;
      const r = v.getBoundingClientRect(), d = document.createElement('div');
      d.className = 'glyph'; d.setAttribute('aria-hidden', 'true');
      d.innerHTML = on ? '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
      d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px';
      document.body.appendChild(d); setTimeout(() => d.remove(), 900);
    };
    g._play = play; g._pause = pause;
    btn && btn.addEventListener('click', () => (wanted ? pause(true) : play(true)));
    g.addEventListener('click', (e) => {
      if (e.target.tagName !== 'VIDEO' || g.hasAttribute('data-wipe')) return;
      glyph(e.target, !wanted); wanted ? pause(true) : play(true);
    });
    $$('[data-rates] button', g).forEach((b) => b.addEventListener('click', () => {
      const r = Number(b.dataset.rate);
      $$('[data-rates] button', g).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      g._rate = r; if (wanted) rampTo(r, 480); else each(v => (v.playbackRate = r));
    }));
    speed && speed.addEventListener('click', () => {
      const r = speed.dataset.rate === '0.5' ? 1 : 0.5;
      speed.dataset.rate = String(r); speed.textContent = r === 1 ? '1×' : '0.5×';
      each(v => (v.playbackRate = r));
    });
    let wasPlaying = false;
    bar && bar.addEventListener('pointerdown', () => { wasPlaying = wanted; if (wanted) { cancelAnimationFrame(ramp); each(v => v.pause()); } });
    bar && bar.addEventListener('change', () => { if (wasPlaying) { wasPlaying = false; play(true); } });
    bar && bar.addEventListener('input', () => {
      bar.style.setProperty('--p', (bar.value / 10) + '%');
      const l = lead(); if (!l || !l.duration) return;
      const t = (bar.value / 1000) * l.duration; each(v => (v.currentTime = t));
    });
    // Drift correction and scrub bar update, only while on screen.
    let onScreen = false, raf = 0;
    const tick = () => {
      const l = lead();
      if (l && l.duration) {
        for (const v of vids()) if (v !== l && Math.abs(v.currentTime - l.currentTime) > 0.06) v.currentTime = l.currentTime;
        if (bar && !held(bar)) bar.value = String(Math.round((l.currentTime / l.duration) * 1000));
        if (bar) bar.style.setProperty('--p', (bar.value / 10) + '%');
        if (fc) { const f = fps(), n = Math.max(1, Math.round(l.duration * f)); fc.textContent = `Frame ${Math.min(n, Math.floor(l.currentTime * f + 1e-3) + 1)} / ${n}`; }
      }
      if (onScreen) raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) {
        each(v => { if (v.dataset.src && !v.src) v.src = v.dataset.src; });
        if (wanted) play(false); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
      } else { each(v => v.pause()); }
    }, { rootMargin: '100px 0px' }).observe(g);
    each(v => { v.muted = true; v.playsInline = true; v.loop = true; vis.unobserve(v); });
    g._step = (d) => {
      const l = lead(); if (!l || !l.duration) return;
      wanted = false; setBtn(); cancelAnimationFrame(ramp); each(v => v.pause());
      const f = fps(), n = Math.round(l.duration * f), i = Math.min(n - 1, Math.max(0, Math.floor(l.currentTime * f + 1e-3) + d));
      each(v => { v.currentTime = (i + 0.5) / f; });
      if (!onScreen) tick();
    };
    g._seek = (tt) => { each(v => { v.currentTime = tt; }); };
    g._toggle = () => (wanted ? pause(true) : play(true));
    g._pause = () => pause(false);
    g._setRate = (r) => {
      g._rate = r; $$('[data-rates] button', g).forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.rate) === r)));
      if (wanted) rampTo(r, 480); else each(v => (v.playbackRate = r));
    };
    if (g.hasAttribute('data-keys')) {
      const mark = () => { window.__vamanaActive = g; };
      g.addEventListener('pointerenter', mark); g.addEventListener('focusin', mark); g.addEventListener('pointerdown', mark);
    }
    g._restart = () => { each(v => { v.currentTime = 0; v.playbackRate = g._rate || 1; }); if (wanted) play(); };
    setBtn();
  }
  $$('[data-sync]').forEach(syncGroup);

  /* Wipe slider: [data-wipe] holds two stacked videos; the top one is clipped. */
  $$('[data-wipe]').forEach((w) => {
    const top = $('[data-wipe-top]', w), handle = $('[data-wipe-handle]', w);
    let x = 0.5, target = 0.5, drag = false, raf = 0;
    const paint = () => { w.style.setProperty('--wipe', (x * 100).toFixed(2) + '%'); handle && handle.setAttribute('aria-valuenow', String(Math.round(target * 100))); };
    const step = () => {
      const k = drag ? 0.32 : 0.14;                 // close follow while dragging, slow glide after a click or key
      x += (target - x) * k;
      if (Math.abs(target - x) < 0.0008) x = target;
      paint(); if (x !== target) raf = requestAnimationFrame(step);
    };
    const set = (f) => {
      target = Math.min(1, Math.max(0, f));
      if (reduceMotion) { x = target; paint(); return; }
      cancelAnimationFrame(raf); raf = requestAnimationFrame(step);
    };
    // the first-view hint in motion.js writes --wipe directly; read it back before the user moves the slider
    const sync = () => { const v = parseFloat(getComputedStyle(w).getPropertyValue('--wipe')); if (!isNaN(v)) x = v / 100; };
    const fromEvent = (e) => { const r = w.getBoundingClientRect(); set((e.clientX - r.left) / r.width); };
    w.addEventListener('pointerdown', (e) => { sync(); drag = true; w.setPointerCapture(e.pointerId); fromEvent(e); });
    w.addEventListener('pointermove', (e) => { if (drag || w.dataset.wipe === 'hover') fromEvent(e); });
    w.addEventListener('pointerup', () => (drag = false));
    handle && handle.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { set(x - 0.05); e.preventDefault(); }
      if (e.key === 'ArrowRight') { set(x + 0.05); e.preventDefault(); }
    });
    x = target = 0.5; paint();
  });

  /* State blocks: [data-state='{"scene":"a","method":"b"}'].
     Buttons [data-set="key:val"] (optional data-extra='{"k":"v"}') change state; range inputs [data-range="key"] pick from data-values.
     Videos [data-pattern] / posters [data-poster-pattern] / text [data-text] use {key}; [data-when="key=val|val2"] shows or hides. */
  $$('[data-state]').forEach((scope) => {
    const st = JSON.parse(scope.dataset.state);
    const own = (sel) => $$(sel, scope).filter(el => el.closest('[data-state]') === scope);
    const fill = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (st[k] != null ? st[k] : m));
    const apply = (restart) => {
      own('[data-pattern]').forEach((v) => {
        const src = fill(v.dataset.pattern);
        if (v.dataset.src !== src) {
          v.dataset.src = src;
          if (v.src || v.closest('[data-sync]')) {
            v.classList.add('is-loading');
            v.addEventListener('loadeddata', () => v.classList.remove('is-loading'), { once: true });
            setTimeout(() => v.classList.remove('is-loading'), 1500);  // never stay dim
            // a new src stops playback and the visibility observer will not fire again, so restart unsynced autoplay videos here
            // (play at once: with preload="none" the new src does not load until play is called)
            v.src = src;
            if (!v.closest('[data-sync]') && v.dataset.autoplay !== 'off' && !v.dataset.userPaused && !reduceMotion) v.play().catch(() => {});
          }
        }
        if (v.dataset.posterPattern) v.poster = fill(v.dataset.posterPattern);
      });
      own('[data-img-pattern]').forEach((im) => { const u = fill(im.dataset.imgPattern); if (im.getAttribute('src') !== u) im.src = u; });
      own('[data-text]').forEach((el) => {
        const nt = fill(el.dataset.text); if (el.textContent === nt) return;
        if (reduceMotion || !el.textContent || !el.offsetParent) { el.textContent = nt; return; }
        el.classList.add('txt-out'); clearTimeout(el._tt);
        el._tt = setTimeout(() => { el.textContent = nt; el.classList.remove('txt-out'); }, 140);
      });
      own('[data-set]').forEach((b) => {
        const [k, val] = b.dataset.set.split(':'); const on = String(st[k] === val);
        b.setAttribute(b.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', on);
      });
      own('[data-when]').forEach((el) => {
        const [k, vals] = el.dataset.when.split('='); el.hidden = !vals.split('|').includes(st[k]);
      });
      if (restart) own('[data-sync]').forEach(g => g._restart && setTimeout(g._restart, 40));
    };
    own('[data-set]').forEach((b) => b.addEventListener('click', () => {
      const [k, val] = b.dataset.set.split(':'); st[k] = val;
      if (b.dataset.extra) Object.assign(st, JSON.parse(b.dataset.extra));
      apply(true);
    }));
    own('[data-range]').forEach((r) => {
      const vals = JSON.parse(r.dataset.values), extra = r.dataset.extra ? JSON.parse(r.dataset.extra) : [];
      r.addEventListener('input', () => {
        const i = Number(r.value); st[r.dataset.range] = vals[i]; if (extra[i]) Object.assign(st, extra[i]);
        // keep the playback time when only the quality level changes
        const g = own('[data-sync]')[0]; const lead = g && $('video', g); const t = lead ? lead.currentTime : 0;
        apply(false);
        if (g) setTimeout(() => { $$('video', g).forEach(v => { v.currentTime = t; }); g._play && g._play(); }, 60);
      });
    });
    // Arrow keys move along a tablist.
    own('[role="tablist"]').forEach((tl) => tl.addEventListener('keydown', (e) => {
      const bs = $$('[role="tab"]', tl), i = bs.indexOf(document.activeElement); if (i < 0) return;
      const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
      const b = bs[(i + n + bs.length) % bs.length]; b.focus(); b.click(); e.preventDefault();
    }));
    scope._st = st;
    scope._set = (o) => { Object.assign(st, o); apply(true); };
    apply(false);
  });

  /* Movies: previous / next film, and the left / right arrow keys on the film strips. */
  $$('[data-cine]').forEach((c) => {
    const fr = $$('[data-set]', c), sheet = $('.cine-sheet', c);
    const go = (d) => { const b = fr[(fr.findIndex(x => x.getAttribute('aria-pressed') === 'true') + d + fr.length) % fr.length]; b.click(); return b; };
    $('[data-prev]', c).addEventListener('click', () => go(-1));
    $('[data-next]', c).addEventListener('click', () => go(1));
    // phone: the strips are below the screen, so bring the screen back when a film is picked
    sheet.addEventListener('click', () => { const sc = $('.cine-screen', c); if (sc.getBoundingClientRect().top < 56) sc.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' }); });
    sheet.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); go(d).focus(); } });
  });

  /* Horizontal scrollers: [data-scroller] with [data-prev] / [data-next] and a [data-track]. */
  $$('[data-scroller]').forEach((s) => {
    const tr = $('[data-track]', s); if (!tr) return;
    const step = () => { const f = tr.firstElementChild; return f ? f.getBoundingClientRect().width + 16 : tr.clientWidth; };
    $$('[data-prev]', s).forEach(b => b.addEventListener('click', () => tr.scrollBy({ left: -step(), behavior: reduceMotion ? 'auto' : 'smooth' })));
    $$('[data-next]', s).forEach(b => b.addEventListener('click', () => tr.scrollBy({ left: step(), behavior: reduceMotion ? 'auto' : 'smooth' })));
  });

  /* Gallery: built from window.GALLERY = [{id, title, set, tags:[], ours, gt, poster}] */
  function gallery(root) {
    const ex = (root.dataset.exclude || '').split(',').filter(Boolean);
    const items = (window.GALLERY || []).filter(it => !ex.includes(it.set));
    const grid = $('[data-grid]', root), count = $('[data-count]', root), chips = $$('[data-filter]', root);
    let filter = (Array.from(chips).find(c => c.getAttribute('aria-pressed') === 'true') || { dataset: { filter: 'all' } }).dataset.filter;
    const list = () => items.filter(it => filter === 'all' || it.set === filter || (it.tags || []).includes(filter));
    const render = () => {
      const L = list();
      grid.innerHTML = '';
      L.forEach((it, i) => {
        const b = document.createElement('button');
        b.className = 'g-item'; b.type = 'button'; b.dataset.index = String(i);
        b.style.setProperty('--i', String(i % 14));
        b.setAttribute('aria-label', `Open ${it.title}`);
        b.innerHTML = `<video muted loop playsinline preload="none" poster="${it.poster}" data-src="${it.ours}" data-autoplay="${root.dataset.hover ? 'off' : 'on'}"></video>${it.inthumb && !it.inset ? `<img class="g-in" src="${it.inthumb}" alt="Input" loading="lazy">` : ''}<span class="g-cap"><span class="g-title">${it.title}</span><span class="g-set">${it.setLabel || it.set}</span></span>`;
        grid.appendChild(b);
        const v = $('video', b); watch(v);
        if (root.dataset.hover) {
          b.addEventListener('pointerenter', () => { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); });
          b.addEventListener('pointerleave', () => v.pause());
        }
        b.addEventListener('click', () => openBox(L, i, grid));
      });
      if (count) count.textContent = `${L.length} clip${L.length === 1 ? '' : 's'}`;
    };
    chips.forEach(c => c.addEventListener('click', () => {
      filter = c.dataset.filter;
      chips.forEach(x => x.setAttribute('aria-pressed', String(x === c))); render();
    }));
    render();
  }
  $$('[data-gallery]').forEach(gallery);

  /* Lightbox: input/GT left, ours right, keyboard arrows and Esc. */
  let box, boxList = [], boxI = 0, lastFocus = null;
  function ensureBox() {
    if (box) return box;
    box = document.createElement('dialog'); box.className = 'lightbox';
    box.innerHTML = `<div class="lb-inner"><div class="lb-head"><p class="lb-title"></p><p class="lb-pos"></p><button class="lb-close" type="button" aria-label="Close">×</button></div>
      <div class="lb-media"><figure><video class="lb-gt" muted loop playsinline></video><figcaption>Ground truth</figcaption></figure><figure class="lb-of"><img class="lb-in" alt="Input" hidden><video class="lb-ours" muted loop playsinline></video><figcaption>Ours</figcaption></figure></div>
      <div class="ctl dark"><button class="ctl-btn lb-play" type="button" aria-pressed="true" aria-label="Pause"><svg class="i-play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg><svg class="i-pause" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg></button><input class="ctl-scrub lb-scrub" type="range" min="0" max="1000" value="0" aria-label="Seek"></div>
      <div class="lb-foot"><button type="button" class="lb-prev" aria-label="Previous clip">← Previous</button><span class="lb-hint">Arrow keys to browse, Space to pause, Esc to close</span><button type="button" class="lb-next" aria-label="Next clip">Next →</button></div></div>`;
    document.body.appendChild(box);
    box._close = () => {
      if (reduceMotion || !box.open) { box.close(); return; }
      const to = tileFor(), inner = $('.lb-inner', box);
      box.classList.add('closing');
      if (to) { box.classList.add('flip'); const an = flip(inner, to, true); an.onfinish = () => { box.classList.remove('closing', 'flip'); box.close(); an.cancel(); }; return; }
      setTimeout(() => { box.classList.remove('closing'); box.close(); }, 260);
    };
    box.addEventListener('cancel', (e) => { e.preventDefault(); box._close(); });
    $('.lb-close', box).onclick = () => box._close();
    $('.lb-prev', box).onclick = () => show(boxI - 1);
    $('.lb-next', box).onclick = () => show(boxI + 1);
    box.addEventListener('click', (e) => { if (e.target === box) box._close(); });
    // swipe left / right on the videos to browse (touch and pen)
    let sx = null, sy = null; const media = $('.lb-media', box);
    media.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
    media.addEventListener('pointerup', (e) => {
      if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) show(boxI + (dx < 0 ? 1 : -1));
    });
    const vids = () => $$('.lb-media video', box), pb = $('.lb-play', box), sc = $('.lb-scrub', box);
    const toggle = () => { const on = pb.getAttribute('aria-pressed') !== 'true'; pb.setAttribute('aria-pressed', String(on)); pb.setAttribute('aria-label', on ? 'Pause' : 'Play'); vids().forEach(v => on ? v.play().catch(() => {}) : v.pause()); };
    pb.onclick = toggle;
    sc.addEventListener('input', () => { const l = vids()[1]; if (l.duration) vids().forEach(v => { v.currentTime = sc.value / 1000 * l.duration; }); });
    const lbTick = () => { if (box.open) { const [a, b] = vids(); if (b.duration) { if (!held(sc)) sc.value = String(Math.round(b.currentTime / b.duration * 1000)); sc.style.setProperty('--p', (sc.value / 10) + '%'); if (!a.parentElement.hidden && Math.abs(a.currentTime - b.currentTime) > .06) a.currentTime = b.currentTime; } requestAnimationFrame(lbTick); } };
    box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(boxI - 1); if (e.key === 'ArrowRight') show(boxI + 1); if (e.key === ' ' && e.target.tagName !== 'BUTTON') { toggle(); e.preventDefault(); } });
    box._tick = lbTick;
    box.addEventListener('close', () => { $$('video', box).forEach(v => v.pause()); lastFocus && lastFocus.focus(); });
    return box;
  }
  function show(i) {
    boxI = (i + boxList.length) % boxList.length; const it = boxList[boxI];
    $('.lb-title', box).textContent = it.title;
    $('.lb-pos', box).textContent = [`${boxI + 1} of ${boxList.length}`, it.setLabel, it.credit].filter(Boolean).join(' · ');
    const gt = $('.lb-gt', box), ours = $('.lb-ours', box);
    [gt, ours].forEach(v => { v.classList.add('is-loading'); v.addEventListener('loadeddata', () => v.classList.remove('is-loading'), { once: true }); });
    gt.src = it.gt || it.input || ''; ours.src = it.ours;
    gt.parentElement.hidden = !(it.gt || it.input);
    const solo = !(it.gt || it.input), im = $('.lb-in', box);  // ours alone, centred; input still beside it, top left
    $('.lb-media', box).classList.toggle('solo', solo); im.hidden = !(solo && it.inthumb && !it.inset); if (it.inthumb) im.src = it.inthumb;
    $('figcaption', gt.parentElement).textContent = it.gt ? 'Ground truth' : 'Input';
    [gt, ours].forEach(v => { v.currentTime = 0; v.play().catch(() => {}); });
  }
  let boxGrid = null;
  const tileFor = () => { const t = boxGrid && boxGrid.children[boxI]; if (!t) return null; const r = t.getBoundingClientRect(); return (r.bottom > 0 && r.top < innerHeight) ? r : null; };
  const flip = (inner, from, reverse) => {   // scale the dialog card from / to a tile rectangle
    const to = inner.getBoundingClientRect(); if (!from || !to.width) return false;
    const sx = from.width / to.width, sy = from.height / to.height, dx = from.left - to.left, dy = from.top - to.top;
    const a = [{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: .4, borderRadius: '14px' }, { transform: 'none', opacity: 1, borderRadius: getComputedStyle(inner).borderRadius }];
    return inner.animate(reverse ? a.slice().reverse() : a, { duration: reverse ? 340 : 520, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
  };
  function openBox(list, i, grid) {
    lastFocus = document.activeElement; ensureBox(); boxList = list; boxGrid = grid || null; boxI = i;
    const from = !reduceMotion && tileFor();
    box.classList.toggle('flip', !!from); box.showModal(); show(i);
    if (from) { const an = flip($('.lb-inner', box), from, false); an && (an.onfinish = () => an.cancel()); }
    const pb = $('.lb-play', box); pb.setAttribute('aria-pressed', 'true'); requestAnimationFrame(box._tick);
  }
  window.VAMANA = { openBox };

  /* Section nav: mark the section in view. */
  const navLinks = $$('[data-nav] a[href^="#"]:not(.bar-name)');
  if (navLinks.length) {
    const map = new Map(navLinks.map(a => [a.getAttribute('href').slice(1), a]));
    const navObs = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) {
        navLinks.forEach(a => a.removeAttribute('aria-current'));
        const a = map.get(e.target.id); a && a.setAttribute('aria-current', 'true');
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); s && navObs.observe(s); });
  }
  /* Keyboard for players marked data-keys: , . step a frame, K pause, J / L slower / faster. */
  const anyKeys = document.querySelector('[data-sync][data-keys]');
  if (anyKeys) document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    let g = window.__vamanaActive;
    if (!g || !g.isConnected || g.getBoundingClientRect().bottom < 0 || g.getBoundingClientRect().top > innerHeight) {
      g = $$('[data-sync][data-keys]').find(x => { const r = x.getBoundingClientRect(); return r.top < innerHeight * .6 && r.bottom > innerHeight * .3; });
    }
    if (!g || !g._step) return;
    const k = e.key.toLowerCase();
    if (k === ',' || k === '<') { g._step(-1); e.preventDefault(); }
    else if (k === '.' || k === '>') { g._step(1); e.preventDefault(); }
    else if (k === 'k') { g._toggle(); e.preventDefault(); }
    else if (k === 'j') { g._setRate(0.5); e.preventDefault(); }
    else if (k === 'l') { g._setRate(2); e.preventDefault(); }
  });

  /* Links that remember the view: [data-link] blocks copy a URL with their state and the current time; opening one restores it. */
  const toast = (msg) => {
    const el = $('[data-toast]'); if (!el) return;
    el.textContent = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2200);
  };
  const linkFor = (blk) => {
    const scope = blk.matches('[data-state]') ? blk : $('[data-state]', blk);
    const q = new URLSearchParams(); q.set('b', blk.dataset.link);
    if (scope && scope._st) Object.entries(scope._st).forEach(([k, v]) => q.set(k, v));
    const g = $('[data-sync]', blk), l = g && $('video', g);
    if (l) q.set('t', l.currentTime.toFixed(3));
    return location.origin + location.pathname + '#' + q.toString();
  };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (_) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok; }
  };
  window.VAMANA.linkFor = linkFor; window.VAMANA.toast = toast; window.VAMANA.copy = copy;
  $$('[data-link] [data-copy-link]').forEach(b => b.addEventListener('click', async () => {
    const url = linkFor(b.closest('[data-link]')); const ok = await copy(url);
    history.replaceState(null, '', url.slice(url.indexOf('#')));
    toast(ok ? 'Link copied. It opens this view at this frame.' : 'Link in the address bar.');
    if (!b._label) b._label = b.innerHTML;
    b.classList.add('done'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4z"/></svg>Link copied';
    clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('done'); b.innerHTML = b._label; }, 1800);
  }));
  const restore = () => {
    const h = new URLSearchParams(location.hash.slice(1)); const id = h.get('b'); if (!id) return;
    const blk = document.querySelector(`[data-link="${CSS.escape(id)}"]`); if (!blk) return;
    const scope = blk.matches('[data-state]') ? blk : $('[data-state]', blk);
    const o = {}; h.forEach((v, k) => { if (k !== 'b' && k !== 't') o[k] = v; });
    if (scope && scope._set) scope._set(o);
    const tt = Number(h.get('t') || 0);
    setTimeout(() => {
      blk.scrollIntoView({ block: 'start' });
      const g = $('[data-sync]', blk); if (!g) return;
      const vids = $$('video', g);
      const go = () => { g._pause && g._pause(); g._seek && g._seek(tt); };
      vids.forEach(v => { if (v.dataset.src && !v.src) v.src = v.dataset.src; });
      if (vids[0] && vids[0].readyState >= 1) setTimeout(go, 200); else vids[0] && vids[0].addEventListener('loadedmetadata', () => setTimeout(go, 200), { once: true });
      setTimeout(go, 1500);   // again after the group's own visibility start
    }, 150);
  };
  if (location.hash.includes('b=')) addEventListener('load', restore);

  /* Nav over dark hero vs light body. */
  const bar = $('[data-bar]'), hero = $('[data-hero]');
  if (bar && hero) new IntersectionObserver(([e]) => bar.classList.toggle('on-light', !e.isIntersecting), { rootMargin: '-56px 0px 0px 0px' }).observe(hero);
})();
