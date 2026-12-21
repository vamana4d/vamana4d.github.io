/* VAMANA4D Lab: all experiments. Data: window.LAB (assets/js/lab-data.js). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LAB = window.LAB || {};
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
  const visible = (fn) => (node) => new IntersectionObserver(([e]) => fn(e.isIntersecting), { rootMargin: '120px 0px' }).observe(node);
  const groupOf = (n) => n.closest('[data-sync]') || $('[data-sync]', n);
  const lead = (g) => $('video', g);

  /* ---------- 1. Synced magnifier: a ring on each video, the zoom in the row below ---------- */
  $$('[data-loupe-root]').forEach((lb) => {
    let u = .5, v = .55, tu = .5, tv = .55, raf = 0, on = false;
    const zoom = () => Number((lb._st && lb._st.zoom) || 3);
    const groups = $$('[data-loupe]', lb); if (!groups.length) return;   // a root without loupe grids: nothing to draw
    const cur = () => groups.find(g => !g.hidden) || groups[0];
    const draw = () => {
      u += (tu - u) * (reduce ? 1 : .2); v += (tv - v) * (reduce ? 1 : .2);
      const g = cur(), tiles = $$('.lz', g), dets = $$('.dcanvas', g), dpr = Math.min(2, devicePixelRatio || 1), z = zoom();
      tiles.forEach((t, i) => {
        const vid = $('video', t), ring = $('.ring', t), d = dets[i];
        const W = t.clientWidth, H = t.clientHeight, D = Math.max(18, Math.min(W, H) / z);   // ring = the region shown below
        ring.style.width = ring.style.height = D + 'px';
        ring.style.transform = `translate(${u * W - D / 2}px, ${v * H - D / 2}px)`;
        if (!d) return;
        const cw = Math.round(d.clientWidth * dpr); if (d.width !== cw) { d.width = d.height = cw; }
        if (vid.readyState < 2 || !vid.videoWidth) return;
        const sw = vid.videoWidth * D / W, sh = vid.videoHeight * D / H, sx = u * vid.videoWidth - sw / 2, sy = v * vid.videoHeight - sh / 2;
        const ctx = d.getContext('2d'); ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#1a1a1c'; ctx.fillRect(0, 0, d.width, d.height); ctx.drawImage(vid, sx, sy, sw, sh, 0, 0, d.width, d.height);
      });
      raf = on ? requestAnimationFrame(draw) : 0;
    };
    visible((x) => { on = x; if (on && !raf) raf = requestAnimationFrame(draw); })(lb);
    groups.forEach((g) => {
      const move = (e) => { const t = e.target.closest('.lz'); if (!t) return; const r = t.getBoundingClientRect();
        tu = Math.min(.96, Math.max(.04, (e.clientX - r.left) / r.width)); tv = Math.min(.96, Math.max(.04, (e.clientY - r.top) / r.height)); };
      g.addEventListener('pointermove', move); g.addEventListener('pointerdown', move);
      g.addEventListener('wheel', (e) => {
        if (!e.target.closest('.lz')) return; e.preventDefault();
        const z = Math.min(4, Math.max(2, zoom() + (e.deltaY < 0 ? 1 : -1)));
        const b = $(`[data-set="zoom:${z}"]`, lb); b && b.click();
      }, { passive: false });
    });
  });

  /* ---------- 2. Anatomy: focus a part; size squares grow when seen ---------- */
  const anat = $('[data-anatomy]');
  if (anat) {
    $$('[data-g]', anat).forEach(n => {
      n.addEventListener('pointerenter', () => anat.classList.add('focus-' + n.dataset.g));
      n.addEventListener('pointerleave', () => anat.className = anat.className.replace(/\s?focus-\w+/g, ''));
    });
    const bars = $$('.segbar', anat);
    if (!reduce) { bars.forEach(bar => bar.classList.add('pre'));
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); bars.forEach(bar => bar.classList.remove('pre')); } }, { threshold: .5 }).observe(bars[0]); }
    const sz = $('[data-sizes]', anat);
    sz && new IntersectionObserver(([e], o) => { if (e.isIntersecting) { sz.classList.add('in'); o.disconnect(); } }, { threshold: .35 }).observe(sz);
  }

  /* ---------- 5 / 7. Hold to flick, and hold to see what was filmed ---------- */
  $$('[data-flick]').forEach((f) => {
    const stage = $('.stage', f), tag = $('.flick-tag', f), alt = $('.flick-alt', f);
    let held = false;
    const set = (h) => { if (h === held) return; held = h; f.classList.toggle('held', h); tag.textContent = h ? alt.textContent : tag.dataset.orig; };
    tag.dataset.orig = tag.textContent;
    new MutationObserver(() => { if (!held) tag.dataset.orig = tag.textContent; }).observe(tag, { childList: true });
    stage.addEventListener('pointerdown', (e) => { e.preventDefault(); stage.setPointerCapture(e.pointerId); set(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => stage.addEventListener(ev, () => set(false)));
    stage.addEventListener('contextmenu', e => e.preventDefault());
    let over = false; stage.addEventListener('pointerenter', () => over = true); stage.addEventListener('pointerleave', () => over = false);
    addEventListener('keydown', (e) => { if (over && e.key.toLowerCase() === 'f' && !e.repeat) set(true); });
    addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'f') set(false); });
  });

  /* ---------- Camera paths: preset paths per scene, time-coloured 3D map, scene-time bar ---------- */
  const cpb = $('[data-campath]');
  if (cpb && window.CAMPATH) {
    const DATA = window.CAMPATH, svg = $('[data-cp-svg]', cpb), list = $('[data-cp-list]', cpb), video = $('[data-cp-video]', cpb);
    const g = groupOf(video), stopChip = $('[data-cp-stop]', cpb), mark = $('[data-cp-mark]', cpb), tval = $('[data-cp-tval]', cpb), credit = $('[data-cp-credit]', cpb);
    const RAMP = [[91, 79, 214], [42, 120, 214], [27, 175, 122], [237, 161, 0], [235, 104, 52]];   // violet, blue, aqua, amber, orange
    const col = (u) => { const x = Math.min(.9999, Math.max(0, u)) * (RAMP.length - 1), k = Math.floor(x), f = x - k;
      const c = RAMP[k].map((v, i) => Math.round(v + (RAMP[k + 1][i] - v) * f)); return `rgb(${c[0]},${c[1]},${c[2]})`; };
    let yaw = -.6, pitch = .5, zoom = 1, ty = yaw, tp = pitch, tz = 1, auto = true, raf = 0, on = false, scene = null, path = null, drawT0 = 0;
    const st = () => cpb._st || { scene: 'lala', path: 'swing' };
    const setup = () => {
      const prevPath = path; scene = DATA[st().scene]; path = scene.paths.find(p => p.id === st().path) || scene.paths[0]; if (path !== prevPath) drawT0 = performance.now();
      credit.textContent = scene.credit;
      list.innerHTML = '';
      scene.paths.forEach((p) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cp-item'; b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', String(p.id === path.id));
        const u0 = Math.min(...p.u), u1 = Math.max(...p.u), frozen = u1 - u0 < 1e-3;
        b.innerHTML = `<i class="cp-sw" style="background:${frozen ? col(u0) : `linear-gradient(90deg,${[0, .25, .5, .75, 1].map(t => col(u0 + (u1 - u0) * t)).join(',')})`}"></i><b>${p.name}</b><span>${p.note}</span>`;
        b.addEventListener('click', () => { cpb._set({ path: p.id }); setup(); });
        list.appendChild(b);
      });
      const src = `assets/clips/${path.src}.mp4?v=1797881006`;
      if (!video.src.endsWith(src)) { video.classList.add('is-loading'); video.addEventListener('loadeddata', () => video.classList.remove('is-loading'), { once: true });
        video.src = src; video.poster = `assets/posters/${path.src}.jpg?v=1797881006`; video.dataset.fps = String(LAB.fps && LAB.fps[path.src] || 30);
        g._restart && setTimeout(g._restart, 40); }
      // bounds for the map
      const pts = scene.paths.flatMap(p => p.C).concat(scene.input);   // frame the cameras; the subject may sit outside the map
      scene._ctr = [0, 1, 2].map(i => pts.reduce((s, q) => s + q[i], 0) / pts.length);
      scene._ext = Math.max(1e-3, ...pts.map(q => Math.hypot(q[0] - scene._ctr[0], q[1] - scene._ctr[1], q[2] - scene._ctr[2]))) * 1.25;
    };
    const proj = (p) => {   // camera space (x right, y down, z forward) -> map; yaw about the vertical, pitch tilts the ground
      const c = scene._ctr, x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
      const cx = Math.cos(yaw) * x - Math.sin(yaw) * z, cz = Math.sin(yaw) * x + Math.cos(yaw) * z;
      const sy = Math.cos(pitch) * y - Math.sin(pitch) * cz, depth = Math.sin(pitch) * y + Math.cos(pitch) * cz;
      const s = 175 / scene._ext * zoom; return [210 + cx * s, 210 + sy * s, depth];
    };
    const line = (a, b, attrs, parent) => { const p = proj(a), q = proj(b); return el('line', Object.assign({ x1: p[0].toFixed(1), y1: p[1].toFixed(1), x2: q[0].toFixed(1), y2: q[1].toFixed(1) }, attrs), parent); };
    const frustum = (c, z, color, size, parent) => {   // a small camera: dot plus a short view ray
      const tip = c.map((v, i) => v + z[i] * size); line(c, tip, { stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round' }, parent);
      const p = proj(c); el('circle', { cx: p[0], cy: p[1], r: 5.5, fill: color, stroke: '#fff', 'stroke-width': 2 }, parent);
    };
    const draw = () => {
      if (auto && !reduce) ty += .0012;
      yaw += (ty - yaw) * .12; pitch += (tp - pitch) * .12; zoom += (tz - zoom) * .12;
      svg.innerHTML = '';
      const ext = scene._ext, c = scene._ctr, gy = Math.max(...scene.paths.flatMap(p => p.C).map(q => q[1])) + ext * .12;   // ground just below the lowest camera
      const gG = el('g', { class: 'cp-ground' }, svg);
      for (let k = -4; k <= 4; k++) {
        line([c[0] + k * ext / 4, gy, c[2] - ext], [c[0] + k * ext / 4, gy, c[2] + ext], {}, gG);
        line([c[0] - ext, gy, c[2] + k * ext / 4], [c[0] + ext, gy, c[2] + k * ext / 4], {}, gG);
      }
      // other paths: quiet grey, clickable
      scene.paths.forEach((p) => {
        if (p === path) return;
        const d = p.C.map((q, i) => { const r = proj(q); return (i ? 'L' : 'M') + r[0].toFixed(1) + ' ' + r[1].toFixed(1); }).join('');
        const e = el('path', { d, class: 'cp-other' }, svg); e.addEventListener('click', () => { cpb._set({ path: p.id }); setup(); });
        const t = el('title', {}, e); t.textContent = p.name;
      });
      // input cameras
      if (scene.input.length > 1) { const d = scene.input.map((q, i) => { const r = proj(q); return (i ? 'L' : 'M') + r[0].toFixed(1) + ' ' + r[1].toFixed(1); }).join(''); el('path', { d, class: 'cp-input' }, svg); }
      const tg = proj(scene.target); el('circle', { cx: tg[0], cy: tg[1], r: 3.5, class: 'cp-target' }, svg);
      const tl = el('text', { x: tg[0] + 8, y: tg[1] + 4, class: 'cp-tlabel' }, svg); tl.textContent = 'subject';
      // selected path: time-coloured segments, stopped-time segments get a soft halo
      const C = path.C, U = path.u;
      const k = reduce ? 1 : Math.min(1, (performance.now() - drawT0) / 900), ke = 1 - Math.pow(1 - k, 3), nDraw = Math.max(2, Math.round(ke * C.length));
      for (let i = 1; i < nDraw; i++) {
        const stopped = Math.abs(U[i] - U[i - 1]) < 1e-5;
        if (stopped) line(C[i - 1], C[i], { stroke: col(U[i]), 'stroke-width': 9, 'stroke-opacity': .22, 'stroke-linecap': 'round' }, svg);
        line(C[i - 1], C[i], { stroke: col((U[i] + U[i - 1]) / 2), 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
      }
      if (scene.input.length === 1) frustum(scene.input[0], path.Z[0].map(() => 0).map((_, i) => [0, 0, 1][i]), '#5f6168', ext * .12, svg);
      // current camera
      const l = video, f = l.duration ? l.currentTime / l.duration : 0, j = Math.min(C.length - 1, Math.floor(f * C.length));
      frustum(C[j], path.Z[j], col(U[j]), ext * .35, svg);
      // time bar + stop chip
      mark.style.left = (U[j] * 100) + '%'; mark.style.background = col(U[j]); tval.textContent = Math.round(U[j] * 100) + ' %';
      const prev = U[Math.max(0, j - 1)], next = U[Math.min(C.length - 1, j + 1)], stoppedNow = Math.abs(next - prev) < 1e-5;
      stopChip.hidden = !stoppedNow; mark.classList.toggle('stopped', stoppedNow);
      raf = on ? requestAnimationFrame(draw) : 0;
    };
    let drag = null;
    svg.addEventListener('pointerdown', (e) => { auto = false; drag = [e.clientX, e.clientY, ty, tp]; svg.setPointerCapture(e.pointerId); svg.classList.add('dragging'); });
    svg.addEventListener('pointermove', (e) => { if (!drag) return; ty = drag[2] + (e.clientX - drag[0]) * .01; tp = Math.min(1.5, Math.max(-.1, drag[3] + (e.clientY - drag[1]) * .006)); });
    svg.addEventListener('pointerup', () => { drag = null; svg.classList.remove('dragging'); });
    svg.addEventListener('wheel', (e) => { e.preventDefault(); auto = false; tz = Math.min(3, Math.max(.6, tz * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); }, { passive: false });
    $$('[data-view]', cpb).forEach(b => b.addEventListener('click', () => {
      auto = false; const v = b.dataset.view; $$('[data-view]', cpb).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      if (v === 'top') { tp = 1.5; } else if (v === 'side') { tp = 0; } else { tp = .5; tz = 1; }
    }));
    $$('[data-set^="scene:"]', cpb).forEach(b => b.addEventListener('click', () => {
      if (reduce) { setTimeout(setup, 0); return; }
      svg.style.opacity = '0'; list.style.opacity = '0';
      setTimeout(() => { setup(); svg.style.opacity = '1'; list.style.opacity = '1'; }, 200);
    }));
    setup();
    visible((x) => { on = x; if (on && !raf) raf = requestAnimationFrame(draw); })(cpb);
  }

  /* ---------- Bitrate, live: QP slider moves the point along our curve; baselines clickable ---------- */
  const rdb = $('[data-bitrate]');
  if (rdb) {
    const DATA = JSON.parse(rdb.dataset.bitrate), rd = $('[data-rd]', rdb), slider = $('[data-rdqp]', rdb), out = $('[data-rdout]', rdb);
    const W = 520, H = 380, L = 54, R = 16, T = 14, B = 46;
    let clip = null, ys = null, halo = null, pts = [];
    const xs = (mb) => L + Math.log10(mb) / Math.log10(5000) * (W - L - R);
    const ticks = document.createElement('div'); ticks.className = 'qp-ticks';
    const field = document.createElement('div'); field.className = 'qp-field'; slider.before(field); field.append(slider, ticks);
    const pickOurs = (i) => {
      const q = pts[i]; slider.value = String(i);
      clearTimeout(rdb._sw); rdb._sw = setTimeout(() => rdb._set({ gtsrc: clip.gt, ptsrc: clip.pre + q.key, ptlabel: 'Ours, ' + q.label, ptinfo: '' }), rdb._dragging ? 120 : 0);
      out.innerHTML = `<b>${q.label}</b> ${q.mb.toLocaleString('en-US')} MB <span>${q.psnr.toFixed(2)} dB</span>`;
      out.classList.remove('tick'); void out.offsetWidth; out.classList.add('tick');
      halo.setAttribute('cx', xs(q.mb)); halo.setAttribute('cy', ys(q.psnr)); rdb.classList.remove('on-base');
      $$('button', ticks).forEach((b, k) => b.classList.toggle('on', k === i));
    };
    const pickBase = (b) => {
      rdb._set({ gtsrc: 'trk_gt', ptsrc: 'trk_' + b.key, ptlabel: b.label, ptinfo: '' });
      out.innerHTML = `<b>${b.label}</b> ${b.mb.toLocaleString('en-US')} MB (Table 2 mean) <span>${b.psnr.toFixed(2)} dB on this clip</span>`;
      halo.setAttribute('cx', xs(b.mb)); halo.setAttribute('cy', ys(b.psnr)); rdb.classList.add('on-base');
    };
    const build = () => {
      clip = DATA[(rdb._st && rdb._st.clip) || 'trike']; pts = clip.ours.slice().sort((a, b) => b.mb - a.mb);   // slider left = largest
      rd.innerHTML = '';
      const ps = pts.map(q => q.psnr).concat(clip.base.map(b => b.psnr)), y0 = Math.floor(Math.min(...ps) - .6), y1 = Math.ceil(Math.max(...ps) + .4);
      ys = (p) => T + (y1 - p) / (y1 - y0) * (H - T - B);
      [1, 10, 100, 1000].forEach(m => { el('line', { class: 'rd-grid', x1: xs(m), x2: xs(m), y1: T, y2: H - B }, rd); const t = el('text', { class: 'rd-tick', x: xs(m), y: H - B + 18, 'text-anchor': 'middle' }, rd); t.textContent = m >= 1000 ? '1,000' : String(m); });
      const step = (y1 - y0) > 6 ? 2 : 1;
      for (let p = y0; p <= y1; p += step) { el('line', { class: 'rd-grid', x1: L, x2: W - R, y1: ys(p), y2: ys(p) }, rd); const t = el('text', { class: 'rd-tick', x: L - 8, y: ys(p) + 4, 'text-anchor': 'end' }, rd); t.textContent = p; }
      const xl = el('text', { class: 'rd-axis', x: (L + W - R) / 2, y: H - 8, 'text-anchor': 'middle' }, rd); xl.textContent = 'Size per scene (MB, log scale)';
      const yl = el('text', { class: 'rd-axis', x: 14, y: (T + H - B) / 2, transform: `rotate(-90 14 ${(T + H - B) / 2})`, 'text-anchor': 'middle' }, rd); yl.textContent = 'PSNR (dB)';
      const cv = el('path', { class: 'rd-curve', d: pts.slice().reverse().map((q, i) => (i ? 'L' : 'M') + xs(q.mb) + ' ' + ys(q.psnr)).join('') }, rd);
      if (!reduce && !rdb._drawn) { const L0 = cv.getTotalLength(); cv.style.strokeDasharray = L0; cv.style.strokeDashoffset = L0;
        new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); rdb._drawn = true; cv.style.transition = 'stroke-dashoffset 1400ms cubic-bezier(.22,1,.36,1)'; requestAnimationFrame(() => { cv.style.strokeDashoffset = 0; }); } }, { threshold: .4 }).observe(rd); }
      halo = el('circle', { class: 'rd-halo', r: 11 }, rd);
      pts.forEach((q, i) => { const c = el('circle', { class: 'rd-pt ours', cx: xs(q.mb), cy: ys(q.psnr), r: 5, tabindex: 0, role: 'button', 'aria-label': `${q.label}, ${q.mb} MB, ${q.psnr} dB` }, rd);
        c.addEventListener('click', () => pickOurs(i)); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickOurs(i); }); });
      clip.base.forEach((b) => { const c = el('circle', { class: 'rd-pt base', cx: xs(b.mb), cy: ys(b.psnr), r: 6, tabindex: 0, role: 'button', 'aria-label': `${b.label}, ${b.mb} MB, ${b.psnr} dB` }, rd);
        const right = xs(b.mb) > W - 110; const t = el('text', { class: 'rd-lab', x: xs(b.mb) + (right ? -10 : 10), y: ys(b.psnr) + 4, 'text-anchor': right ? 'end' : 'start' }, rd); t.textContent = b.label;
        c.addEventListener('click', () => pickBase(b)); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickBase(b); }); });
      const lo = pts[pts.length - 1]; const ol = el('text', { class: 'rd-lab ours', x: xs(lo.mb) - 4, y: ys(lo.psnr) + 22 }, rd); ol.textContent = 'Ours';
      slider.max = String(pts.length - 1);
      ticks.innerHTML = '';
      pts.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q.key === 'unc' ? 'Raw' : q.label.replace('QP ', '');
        b.style.left = (i / (pts.length - 1) * 100) + '%'; b.setAttribute('aria-label', q.label); b.addEventListener('click', () => pickOurs(i)); ticks.appendChild(b); });
      pickOurs(pts.findIndex(q => q.key === 'qp27'));
    };
    slider.addEventListener('pointerdown', () => { rdb._dragging = true; });
    addEventListener('pointerup', () => { rdb._dragging = false; });
    slider.addEventListener('input', () => pickOurs(Number(slider.value)));
    $$('[data-set^="clip:"]', rdb).forEach(b => b.addEventListener('click', () => setTimeout(build, 0)));
    build();
  }

  /* ---------- 9. Gallery map ---------- */
  const map = $('[data-map]');
  if (map && LAB.e4d_stats) {
    const blk = map.closest('[data-link]'), side = $('[data-mapside]', blk), sv = $('video', side);
    const pts = LAB.e4d_stats, lx = (v) => Math.log10(Math.max(.5, v)), ly = (v) => Math.log10(Math.max(1, v));
    const x0 = lx(.5), x1 = lx(Math.max(200, ...pts.map(p => p.rot)) * 1.15), y0 = ly(2), y1 = ly(Math.max(220, ...pts.map(p => p.speed)) * 1.25);
    const axes = document.createElement('div'); axes.className = 'map-axes'; map.appendChild(axes);
    [1, 10, 100].forEach(t => { const s = document.createElement('span'); s.className = 'mx'; s.style.left = ((lx(t) - x0) / (x1 - x0) * 100) + '%'; s.textContent = t + '°'; axes.appendChild(s); });
    [3, 10, 30, 100].forEach(t => { const s = document.createElement('span'); s.className = 'my'; s.style.bottom = ((ly(t) - y0) / (y1 - y0) * 100) + '%'; s.textContent = t + ' px/s'; axes.appendChild(s); });
    const show = (p) => {
      sv.src = p.src || `assets/clips/e4d_${p.id}_ours.mp4`; sv.play().catch(() => {});
      $('.mt', side).textContent = p.title;
      $('.mm', side).textContent = `${p.io === 'in' ? 'Indoor' : 'Outdoor'} · ${p.movers} mover${p.movers === '1' ? '' : 's'} · camera turns up to ${p.rot}° · ${p.speed} px/s`;
      $('.mc', side).textContent = `Flickr, ${p.lic}${p.up && p.up !== '(not given)' ? ', ' + p.up : ''}`;
      $$('.dot', map).forEach(d => d.classList.toggle('on', d.dataset.id === p.id));
    };
    pts.forEach((p, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dot'; b.dataset.id = p.id;
      b.style.left = ((lx(p.rot) - x0) / (x1 - x0) * 100) + '%'; b.style.bottom = ((ly(p.speed) - y0) / (y1 - y0) * 100) + '%';
      b.style.setProperty('--i', i); b.setAttribute('aria-label', `${p.title}: camera ${p.rot} degrees, ${p.speed} pixels per second`);
      b.innerHTML = `<img src="${p.poster || `assets/posters/e4d_${p.id}_ours.jpg`}" alt="" loading="lazy">`;
      b.addEventListener('pointerenter', () => show(p)); b.addEventListener('focus', () => show(p)); b.addEventListener('click', () => show(p));
      map.appendChild(b);
    });
    const filt = () => {
      const st = blk._st || {}; const mv = (m) => { const n = parseInt(m, 10); return isNaN(n) ? 3 : Math.min(3, n); };
      $$('.dot', map).forEach((d, i) => { const p = pts[i];
        const ok = (st.io === 'all' || p.io === st.io) && (st.mv === 'all' || String(mv(p.movers)) === st.mv);
        d.classList.toggle('off', !ok); d.tabIndex = ok ? 0 : -1; });
    };
    $$('[data-set]', blk).forEach(b => b.addEventListener('click', () => setTimeout(filt, 0)));
    filt(); show(pts.slice().sort((a, b) => b.rot - a.rot)[3]);
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { map.classList.add('in'); o.disconnect(); } }, { threshold: .3 }).observe(map);
  }

  /* ---------- 12. Link demo ---------- */
  const demo = $('[data-demo-link]');
  if (demo) demo.addEventListener('click', async () => {
    const blk = $('#loupe [data-link]'), g = $('[data-sync]', blk), l = lead(g);
    if (l && l.duration) { g._pause(); g._seek(11.5 / (Number(l.dataset.fps) || 7)); }
    setTimeout(async () => { const url = window.VAMANA.linkFor(blk); const ok = await window.VAMANA.copy(url);
      $('[data-demo-out]').textContent = ok ? 'Copied. Paste it in a new tab.' : url; window.VAMANA.toast(ok ? 'Link copied.' : 'Copy the link shown.'); }, 120);
  });
})();
