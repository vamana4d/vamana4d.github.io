/* Everyday4D data page. Clip data: window.E4D (assets/js/e4d-data.js, paper Table 15 + live Flickr licenses).
   Result numbers below are copied from the paper (VAMANA4D_arxiv.pdf); the table each row comes from is named next to it. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none)').matches;
  const D = window.E4D || [];
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f1 = (v) => Number(v).toFixed(1);
  const group = (c) => c.subject === 'people' ? 'people' : c.subject === 'animal' ? 'animal' : 'other';
  const mvBin = (c) => c.movers === 1 ? '1' : c.movers <= 3 ? '2-3' : '4+';
  const box = () => window.VAMANA && window.VAMANA.openBox;
  const item = (c) => ({ title: `${c.E} · ${c.name}`, setLabel: c.scene, ours: c.src, _c: c });   // the original clip, not our render

  /* ---------- shared filter state ---------- */
  const F = { io: 'all', subj: 'all', mv: 'all' };
  const FG = [
    ['io', 'Scene', [['all', 'All'], ['out', 'Outdoor'], ['in', 'Indoor']]],
    ['subj', 'Subject', [['all', 'All'], ['people', 'People'], ['animal', 'Animals'], ['other', 'Vehicles, machines, fire']]],
    ['mv', 'Movers', [['all', 'All'], ['1', '1'], ['2-3', '2–3'], ['4+', '4+']]],
  ];
  const ok = (c) => (F.io === 'all' || c.io === F.io) && (F.subj === 'all' || group(c) === F.subj) && (F.mv === 'all' || mvBin(c) === F.mv);
  const subs = [];
  const setF = (k, v) => { F[k] = F[k] === v && v !== 'all' ? 'all' : v; subs.forEach(f => f()); };
  $$('[data-filters]').forEach((root) => {
    FG.forEach(([k, lab, opts]) => {
      const g = h('div', 'fgroup'); g.appendChild(h('span', 'clab', lab));
      opts.forEach(([v, t]) => { const b = h('button', 'chip', t); b.type = 'button'; b.addEventListener('click', () => setF(k, v)); b.dataset.k = k; b.dataset.v = v; g.appendChild(b); });
      root.appendChild(g);
    });
  });
  subs.push(() => $$('[data-filters] .chip').forEach(b => b.setAttribute('aria-pressed', String(F[b.dataset.k] === b.dataset.v))));

  /* ---------- hover-to-play on a tile: a video fades in over the poster ---------- */
  const hoverPlay = (tile, c, media) => {
    let v = null;
    const on = () => {
      if (!v) { v = h('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = c.src; media.appendChild(v);
        v.addEventListener('playing', () => v.classList.add('on')); }
      v.play().catch(() => {}); if (v.readyState > 2) v.classList.add('on');
    };
    const off = () => { if (v) { v.classList.remove('on'); setTimeout(() => v && !v.classList.contains('on') && v.pause(), 460); } };
    tile.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
    tile.addEventListener('pointerleave', off); tile.addEventListener('focus', on); tile.addEventListener('blur', off);
  };

  /* ---------- hero mosaic: posters; a few tiles at a time fade into their video ---------- */
  const mos = $('[data-mosaic]');
  if (mos) {
    D.forEach((c, i) => {
      const b = h('button', 'mtile'); b.type = 'button'; b.style.setProperty('--i', i); b.setAttribute('aria-label', `${c.E} ${c.name}`);
      b.appendChild(Object.assign(h('img'), { src: c.poster, alt: '', loading: i < 12 ? 'eager' : 'lazy' }));
      b.addEventListener('click', () => openWithStats(D.map(item), i, mos));
      mos.appendChild(b);
    });
    if (!reduce) {
      let vis = false, live = 0, timer = 0;
      const maxLive = () => innerWidth < 600 ? 2 : 4;
      const spark = () => {
        if (!vis) return;
        const tiles = $$('.mtile', mos).filter(t => t.offsetParent && !t.querySelector('video'));
        if (live < maxLive() && tiles.length) {
          const t = tiles[Math.floor(Math.random() * tiles.length)], c = D[[...mos.children].indexOf(t)];
          const v = h('video'); v.muted = true; v.loop = true; v.playsInline = true; v.src = c.src; t.appendChild(v); live++;
          v.addEventListener('playing', () => v.classList.add('on'), { once: true });
          v.play().catch(() => {});
          setTimeout(() => { v.classList.remove('on'); setTimeout(() => { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); live--; }, 950); }, 6500 + Math.random() * 2500);
        }
        timer = setTimeout(spark, 1700);
      };
      new IntersectionObserver(([e]) => {
        vis = e.isIntersecting; clearTimeout(timer);
        $$('video', mos).forEach(v => vis ? v.play().catch(() => {}) : v.pause());
        if (vis) timer = setTimeout(spark, 900);
      }, { threshold: .15 }).observe(mos);
    }
  }

  /* ---------- side card (scatter) and lightbox stats ---------- */
  const statsHTML = (c) => [
    ['Camera rotation', f1(c.rot) + '°'], ['Camera translation', c.transl.toFixed(3) + ' depth'], ['Subject speed', f1(c.speed) + ' px/s'], ['Moving area', f1(c.area) + ' %'],
    ['Movers', c.movers], ['Scene', c.io === 'in' ? 'Indoor' : 'Outdoor'], ['Subject', c.subject], ['ID', c.E],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  const licHTML = (c) => `<a href="${c.url}" target="_blank" rel="noopener">“${esc(c.title)}”</a> by ${esc(c.author)}, <a href="${c.licUrl}" target="_blank" rel="noopener">${c.lic}</a>`;
  const side = $('[data-side]');
  let sideId = null;
  const showSide = (c) => {
    if (!side || sideId === c.id) return; sideId = c.id;
    const v = $('video', side);
    side.classList.add('swap');
    setTimeout(() => {
      $('.ss-title', side).textContent = `${c.E} · ${c.name}`; $('.ss-scene', side).textContent = c.scene;
      $('.ss-stats', side).innerHTML = statsHTML(c).split('<div>').slice(0, 5).join('<div>'); $('.ss-lic', side).innerHTML = licHTML(c);
      side.classList.remove('swap');
    }, reduce ? 0 : 140);
    v.poster = c.poster; v.dataset.src = c.src; v.src = c.src; v.play().catch(() => {});
  };

  // lightbox: add a stats panel under the video, kept in step with prev / next
  let lbList = [];
  const openWithStats = (list, i, grid) => {
    lbList = list; box()(list, i, grid);
    const inner = $('.lightbox .lb-inner'); if (!inner) return;
    let st = $('.lb-stats', inner);
    if (!st) {
      st = h('div', 'lb-stats', '<dl class="ss-stats"></dl><p class="ss-lic"></p>'); $('.ctl', inner).after(st);
      const fill = () => { const it = lbList.find(x => x.title === $('.lb-title', inner).textContent); if (!it) { st.hidden = true; return; } st.hidden = false;
        $('.ss-stats', st).innerHTML = statsHTML(it._c); $('.ss-lic', st).innerHTML = licHTML(it._c); };
      new MutationObserver(fill).observe($('.lb-title', inner), { childList: true, characterData: true, subtree: true });
      st._fill = fill;
    }
    st._fill();
  };

  /* ---------- scatter ---------- */
  const AX = {
    rot: { lab: 'Camera rotation (°, log scale)', short: 'Camera rotation', unit: '°', ticks: [1, 3, 10, 30, 100] },
    transl: { lab: 'Camera translation (× median depth, log scale)', short: 'Camera translation', unit: '', ticks: [0.003, 0.01, 0.03, 0.1, 0.3, 1] },
    speed: { lab: 'Subject speed (px/s, log scale)', short: 'Subject speed', unit: ' px/s', ticks: [10, 30, 100, 300] },
    area: { lab: 'Moving area (% of frame, log scale)', short: 'Moving area', unit: ' %', ticks: [3, 10, 30, 100] },
  };
  const COL = { people: 'var(--c-people)', animal: 'var(--c-animal)', other: 'var(--c-other)' };
  const GLAB = { people: 'People', animal: 'Animals', other: 'Vehicles, machines, fire' };
  const scat = $('[data-scat]');
  if (scat) {
    const plot = $('[data-plot]', scat), S = { x: 'rot', y: 'speed' };
    const dom = (k) => { const vs = D.map(c => c[k]); const a = Math.log10(Math.min(...vs)), b = Math.log10(Math.max(...vs)), p = (b - a) * .06; return [a - p, b + p]; };
    const pos = (k, v) => { const [a, b] = dom(k); return (Math.log10(v) - a) / (b - a) * 100; };
    const tip = h('div', 'pt-tip'); plot.appendChild(tip);
    const grid = h('div'); plot.prepend(grid);
    const pts = D.map((c) => {
      const b = h('button', 'pt' + (c.io === 'in' ? ' in' : '')); b.type = 'button'; b.style.setProperty('--c', COL[group(c)]);
      const say = () => `${c.E} ${c.name}: ${AX[S.x].short} ${c[S.x]}${AX[S.x].unit}, ${AX[S.y].short} ${c[S.y]}${AX[S.y].unit}`;  // aria only
      const hi = () => { $$('.pt.on', plot).forEach(x => x.classList.remove('on')); b.classList.add('on'); showSide(c);
        tip.textContent = `${c.E} · ${c.name}`; tip.style.left = b.style.left; tip.style.bottom = b.style.bottom; tip.style.top = 'auto';
        tip.style.transform = 'translate(-50%, -18px)'; tip.classList.add('on'); };
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hi(); });
      b.addEventListener('pointerleave', () => tip.classList.remove('on'));
      b.addEventListener('focus', hi); b.addEventListener('blur', () => tip.classList.remove('on'));
      b.addEventListener('click', () => {
        if (touch && !b.classList.contains('on')) { hi(); return; }
        const list = D.filter(ok).map(item); openWithStats(list, list.findIndex(x => x._c === c), null);
      });
      b._say = say; plot.appendChild(b); return b;
    });
    const draw = () => {
      grid.innerHTML = '';
      ['x', 'y'].forEach((ax) => AX[S[ax]].ticks.forEach((t) => {
        const p = pos(S[ax], t); if (p < 0 || p > 100) return;
        const l = h('i', 'gl ' + (ax === 'x' ? 'v' : 'h')); l.style[ax === 'x' ? 'left' : 'bottom'] = p + '%'; grid.appendChild(l);
        const k = h('span', 'tk ' + ax, t + (ax === 'x' && S.x === 'rot' ? '°' : '')); k.style[ax === 'x' ? 'left' : 'bottom'] = p + '%'; grid.appendChild(k);
      }));
      pts.forEach((b, i) => { const c = D[i]; b.style.left = pos(S.x, c[S.x]) + '%'; b.style.bottom = pos(S.y, c[S.y]) + '%'; b.setAttribute('aria-label', b._say()); });
      $('[data-xlab]', scat).textContent = AX[S.x].lab; $('[data-ylab]', scat).textContent = AX[S.y].lab;
      tip.classList.remove('on');
    };
    [['x', ['rot', 'transl']], ['y', ['speed', 'area']]].forEach(([ax, keys]) => {
      const tl = $(`[data-ax="${ax}"]`);
      keys.forEach((k) => { const b = h('button', null, AX[k].short); b.type = 'button'; b.setAttribute('role', 'tab');
        b.addEventListener('click', () => { S[ax] = k; $$('button', tl).forEach(x => x.setAttribute('aria-selected', String(x === b))); draw(); });
        b.setAttribute('aria-selected', String(S[ax] === k)); tl.appendChild(b); });
    });
    $('[data-legend]').innerHTML = Object.keys(GLAB).map(g => `<span><i style="--c:${COL[g]}"></i>${GLAB[g]} (${D.filter(c => group(c) === g).length})</span>`).join('') +
      '<span><i style="--c:var(--ink-2)"></i>Outdoor</span><span><i class="ring" style="--c:var(--ink-2)"></i>Indoor</span>';
    subs.push(() => pts.forEach((b, i) => { const o = ok(D[i]); b.classList.toggle('off', !o); b.tabIndex = o ? 0 : -1; }));
    draw();
    showSide(D.slice().sort((a, b) => b.rot - a.rot)[2]);
    pts[D.indexOf(D.slice().sort((a, b) => b.rot - a.rot)[2])].classList.add('on');
  }

  /* ---------- distributions ---------- */
  const dists = $('[data-dists]');
  if (dists) {
    const bin = (v, edges, labs) => labs[edges.findIndex(e => v < e)];
    const CH = [
      { t: 'Scene', k: 'io', rows: [['out', 'Outdoor'], ['in', 'Indoor']], of: c => c.io },
      { t: 'Main subject', k: 'subj', rows: [['people', 'People'], ['animal', 'Animals'], ['vehicle', 'Vehicles'], ['machine', 'Machines, rides'], ['fire', 'Fire']], of: c => c.subject, fk: v => (v === 'people' || v === 'animal') ? v : 'other' },
      { t: 'Movers per clip', k: 'mv', rows: [['1', '1'], ['2-3', '2–3'], ['4+', '4 or more']], of: mvBin },
      { t: 'Camera rotation', rows: [['a', 'under 10°'], ['b', '10–20°'], ['c', '20–40°'], ['d', '40–80°'], ['e', '80° or more']], of: c => bin(c.rot, [10, 20, 40, 80, 1e9], 'abcde') },
      { t: 'Subject speed', rows: [['a', 'under 30 px/s'], ['b', '30–60 px/s'], ['c', '60–120 px/s'], ['d', '120 px/s or more']], of: c => bin(c.speed, [30, 60, 120, 1e9], 'abcd') },
      { t: 'License', rows: [...new Set(D.map(c => c.lic))].sort((a, b) => D.filter(c => c.lic === b).length - D.filter(c => c.lic === a).length).map(l => [l, l]), of: c => c.lic },
    ];
    const max = Math.max(...CH.flatMap(ch => ch.rows.map(([v]) => D.filter(c => ch.of(c) === v).length)));
    CH.forEach((ch) => {
      const card = h('div', 'dist'); card.appendChild(h('h4', null, ch.t));
      ch.rows.forEach(([v, lab]) => {
        const r = h(ch.k ? 'button' : 'div', 'drow'); if (ch.k) { r.type = 'button'; r.title = 'Filter by ' + lab; }
        const all = D.filter(c => ch.of(c) === v).length;
        r.innerHTML = `<span>${lab}</span><span class="dbar"><i class="all" style="width:${all / max * 100}%"></i><i class="sel"></i></span><span class="n"></span>`;
        if (ch.k) r.addEventListener('click', () => setF(ch.k, ch.fk ? ch.fk(v) : v));
        r._upd = () => {
          const n = D.filter(c => ch.of(c) === v && ok(c)).length;
          $('.sel', r).style.width = (n / max * 100) + '%';
          $('.n', r).innerHTML = n === all ? String(all) : `${n}<small>/${all}</small>`;
          if (ch.k) r.setAttribute('aria-pressed', String(F[ch.k] !== 'all' && F[ch.k] === (ch.fk ? ch.fk(v) : v)));
        };
        card.appendChild(r);
      });
      dists.appendChild(card);
    });
    subs.push(() => $$('.drow', dists).forEach(r => r._upd()));
  }

  /* ---------- clip grid ---------- */
  const cg = $('[data-cgrid]');
  if (cg) {
    const tiles = D.map((c) => {
      const b = h('button', 'ctile'); b.type = 'button'; b._c = c;
      b.innerHTML = `<span class="cm"><img src="${c.poster}" alt="" loading="lazy"><span class="cid">${c.E}</span></span><span class="cn">${esc(c.name)}</span><span class="cs">${esc(c.scene)} · ${f1(c.rot)}°</span>`;
      b.setAttribute('aria-label', `${c.E} ${c.name}, ${c.scene}`);
      hoverPlay(b, c, $('.cm', b));
      b.addEventListener('click', () => {
        const vis = $$('.ctile', cg).filter(t => !t.classList.contains('off'));
        const all = vis.length === D.length;
        openWithStats(vis.map(t => item(t._c)), vis.indexOf(b), all ? cg : null);
      });
      cg.appendChild(b); return b;
    });
    const SORTS = [['id', 'ID', (a, b) => a.E.localeCompare(b.E)], ['rot', 'Rotation', (a, b) => b.rot - a.rot], ['speed', 'Speed', (a, b) => b.speed - a.speed], ['mv', 'Movers', (a, b) => b.movers - a.movers || a.E.localeCompare(b.E)]];
    const tl = $('[data-sort]');
    const sortBy = (fn) => {   // FLIP: tiles glide to their new place
      const first = new Map(tiles.map(t => [t, t.getBoundingClientRect()]));
      tiles.slice().sort((a, b) => fn(a._c, b._c)).forEach(t => cg.appendChild(t));
      if (reduce) return;
      tiles.forEach((t) => { const a = first.get(t), b = t.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (dx || dy) t.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)' }); });
    };
    SORTS.forEach(([k, lab, fn], i) => { const b = h('button', null, lab); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === 0));
      b.addEventListener('click', () => { $$('button', tl).forEach(x => x.setAttribute('aria-selected', String(x === b))); sortBy(fn); }); tl.appendChild(b); });
    subs.push(() => {
      let n = 0; tiles.forEach((t) => { const o = ok(t._c); t.classList.toggle('off', !o); n += o; });
      $('[data-gcount]').textContent = n === D.length ? `All ${D.length} clips` : `${n} of ${D.length} clips match`;
    });
  }

  /* ---------- protocol timeline ---------- */
  const tlb = $('[data-timeline]');
  if (tlb) {
    for (let i = 0; i < 53; i++) { const f = h('i', i % 2 ? 'tg' : 'in'); f.style.setProperty('--i', i); f.title = `Frame ${i}: ${i % 2 ? 'held-out target' : 'input'}`; tlb.appendChild(f); }
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { tlb.classList.add('seen'); o.disconnect(); } }, { threshold: .4 }).observe(tlb);
  }

  /* ---------- leaderboard ---------- */
  // Everyday4D cells recomputed over the 30 released clips: /fs/nexus-projects/comp4drecon/e4d_cams/PAPER30_TABLES.md (NEW columns).
  // Size and time columns: paper Tables 2 and 3 (not rebuilt). Scene-specific rows: paper Table 3 (9-clip subset), see cap.
  const LB = {
    posed: { lab: 'Posed', cols: ['PSNR ↑', 'SSIM ↑', 'LPIPS ↓', 'Moving PSNR ↑', 'Moving SSIM ↑', 'Size (MB) ↓'], dir: [1, 1, -1, 1, 1, -1],
      rows: [['4DGT', 17.73, 0.572, 0.432, 15.00, 0.383, 21.8], ['MoVieS', 21.10, 0.710, 0.182, 16.62, 0.464, 3133], ['C4G', 17.63, 0.560, 0.549, 14.54, 0.361, 2.76], ['VAMANA4D (ours)', 24.09, 0.782, 0.202, 22.16, 0.733, 4.05]],
      cap: 'Everyday4D numbers over 22 of 30 clips, the same clips for every method; 8 clips pending (E11, E14, E15, E20, E23, E24, E25, E26). Feed-forward methods with the shared Everyday4D cameras (Pi3X + bundle adjustment). Moving region: the same 20 clips for every method (no moving-region score for E18, E19: no masks at scoring time). Size per scene in MB, from Table 2. Ours at QP27.' },
    free: { lab: 'Pose-free', cols: ['PSNR ↑', 'SSIM ↑', 'LPIPS ↓', 'Moving PSNR ↑', 'Moving SSIM ↑', 'Size (MB) ↓'], dir: [1, 1, -1, 1, 1, -1],
      rows: [['NeoVerse', 18.56, 0.569, 0.309, 15.25, 0.385, 200], ['FL4N', 21.42, 0.672, 0.241, 17.15, 0.474, 520], ['VAMANA4D (ours)', 22.40, 0.703, 0.223, 19.51, 0.597, 4.58]],
      cap: 'Everyday4D numbers over the 30 released clips. Feed-forward methods; each method estimates its own cameras. Moving region: the same 28 clips for every method (no moving-region score for E18, E19: no masks at scoring time). Size per scene in MB, from Table 2. Ours at QP27. C4G does not output source cameras, so it is evaluated only in the posed setting.' },
    ttr: { lab: 'Scene-specific', cols: ['Time (min) ↓', 'PSNR ↑', 'SSIM ↑', 'LPIPS ↓', 'Size (MB) ↓'], dir: [-1, 1, 1, -1, -1],
      rows: [['4DGS', 116.2, 23.94, 0.833, 0.146, 27], ['SoM', 15.0, 23.90, 0.835, 0.189, 9.5], ['SE3BSGS', 162.0, 24.95, 0.860, 0.130, 47], ['USplat4D', 120.2, 24.77, 0.840, 0.126, 74],
        ['MoSca', 66.9, 25.23, 0.856, 0.110, 57], ['MoDec-GS', 28.6, 24.33, 0.863, 0.142, 7.4], ['WorldTree', 76.0, 25.26, 0.856, 0.116, 109], ['VAMANA4D (ours, with TTR)', 9.8, 26.65, 0.890, 0.100, 6.7]],
      cap: 'Per-scene optimization (Table 3 of the paper): means over a 9-clip subset, because most of these baselines ran on only 7 to 15 clips. Over all 30 released clips only two methods have scores: WorldTree 26.37 dB / 0.836 / 0.099 and ours with TTR 26.43 dB / 0.837 / 0.132 (PSNR / SSIM / LPIPS). Ours with test-time refinement (TTR) at QP22. Time: minutes of preprocessing and optimization per scene; time and size as reported in Table 3.' },
  };
  const LBL = {   // label side per point in the quality vs size chart
    posed: { MoVieS: 'left' }, free: { FL4N: 'left', NeoVerse: 'left' },
    ttr: { MoSca: 'up', SE3BSGS: 'left', USplat4D: 'down', SoM: 'down', 'MoDec-GS': 'up' },
  };
  const lb = $('[data-lb]');
  if (lb) {
    const tbl = $('[data-lbtable]', lb), tabs = $('[data-lbtabs]', lb), qs = $('[data-qs]', lb);
    const fmt = (v, j, cols) => /Size/.test(cols[j]) ? (v >= 1000 ? v.toLocaleString('en-US') : String(v)) : /Time/.test(cols[j]) ? v.toFixed(1) : (v < 1 ? v.toFixed(3) : v.toFixed(2));
    const grid = h('div'); qs.appendChild(grid);
    const dots = {};
    const render = (key, first) => {
      const T = LB[key];
      const body = () => {
        const rank = T.cols.map((_, j) => T.rows.map(r => r[j + 1]).sort((a, b) => T.dir[j] * (b - a)));
        tbl.innerHTML = `<thead><tr><th>Method</th>${T.cols.map(c => `<th>${c.replace(/^Moving /, 'Moving<br>').replace(/ \((MB|min)\)/, '<br>($1)')}</th>`).join('')}</tr></thead><tbody>${T.rows.map(r =>
          `<tr class="${/ours/.test(r[0]) ? 'ours' : ''}"><td>${r[0].replace('VAMANA4D', 'V<span class="sc">AMANA</span>4D')}</td>${r.slice(1).map((v, j) =>
            `<td>${v === rank[j][0] ? `<b class="best">${fmt(v, j, T.cols)}</b>` : v === rank[j][1] ? `<span class="second">${fmt(v, j, T.cols)}</span>` : fmt(v, j, T.cols)}</td>`).join('')}</tr>`).join('')}</tbody>`;
        tbl.classList.remove('swap');
      };
      if (first || reduce) body(); else { tbl.classList.add('swap'); setTimeout(body, 240); }
      $('[data-lbcap]', lb).textContent = T.cap + ' Bold: best; underlined: second best.';
      // quality vs size (log size)
      const pi = T.cols.indexOf('PSNR ↑') + 1, si = T.cols.indexOf('Size (MB) ↓') + 1;
      const P = T.rows.map(r => ({ n: r[0], ps: r[pi], mb: r[si] }));
      const lx = [Math.log10(Math.min(...P.map(p => p.mb))) - .25, Math.log10(Math.max(...P.map(p => p.mb))) + (key === 'ttr' ? .5 : .25)];
      const ly = [Math.floor(Math.min(...P.map(p => p.ps)) - .4), Math.ceil(Math.max(...P.map(p => p.ps)) + .4)];
      const X = (mb) => (Math.log10(mb) - lx[0]) / (lx[1] - lx[0]) * 100, Y = (ps) => (ps - ly[0]) / (ly[1] - ly[0]) * 100;
      grid.innerHTML = '';
      (qs.clientWidth < 380 ? [1, 10, 100, 1000] : [1, 3, 10, 30, 100, 300, 1000, 3000]).forEach(t => { const p = X(t); if (p < 0 || p > 100) return;
        const l = h('i', 'gl v'); l.style.left = p + '%'; grid.appendChild(l); const k = h('span', 'tk x', t >= 1000 ? t.toLocaleString('en-US') : t); k.style.left = p + '%'; grid.appendChild(k); });
      for (let y = ly[0]; y <= ly[1]; y++) { const p = Y(y); const l = h('i', 'gl h'); l.style.bottom = p + '%'; grid.appendChild(l); const k = h('span', 'tk y', y); k.style.bottom = p + '%'; grid.appendChild(k); }
      Object.values(dots).forEach(d => { d.q.style.opacity = d.l.style.opacity = '0'; });
      P.forEach((p) => {
        const name = p.n.replace(/ \(ours.*\)/, ' (ours)');
        let d = dots[p.n];
        if (!d) { d = dots[p.n] = { q: h('i', 'q' + (/ours/.test(p.n) ? ' ours' : '')), l: h('span', 'ql' + (/ours/.test(p.n) ? ' ours' : '')) }; qs.append(d.q, d.l);
          d.q.style.left = d.l.style.left = '0%'; d.q.style.bottom = d.l.style.bottom = '0%'; }
        d.l.innerHTML = name.replace('VAMANA4D', 'Ours').replace(' (ours)', ''); d.l.className = 'ql' + (/ours/.test(p.n) ? ' ours' : '') + (LBL[key][p.n] ? ' ' + LBL[key][p.n] : '');
        d.q.title = `${p.n}: ${p.ps} dB PSNR, ${p.mb} MB`;
        requestAnimationFrame(() => { d.q.style.left = d.l.style.left = X(p.mb) + '%'; d.q.style.bottom = d.l.style.bottom = Y(p.ps) + '%'; d.q.style.opacity = d.l.style.opacity = '1'; });
      });
      $('[data-qscap]', lb).textContent = 'Everyday4D PSNR (dB) against size per scene (MB, log scale). Up and to the left is better.';
    };
    Object.entries(LB).forEach(([k, T], i) => { const b = h('button', null, T.lab); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === 0));
      b.addEventListener('click', () => { $$('button', tabs).forEach(x => x.setAttribute('aria-selected', String(x === b))); render(k); }); tabs.appendChild(b); });
    render('posed', true);
  }

  /* ---------- movers (Table 21) ---------- */
  const mvc = $('[data-movers]');
  if (mvc) {
    const G = [['1 mover (16 clips)', 23.80, 0.227, 21.65, 0.251], ['2 movers (5 clips)', 24.76, 0.171, 20.51, 0.253], ['3+ movers (9 clips)', 24.23, 0.166, 24.54, 0.148]];
    const top = 26;
    mvc.innerHTML = G.map(g => `<div class="mv-row"><span>${g[0]}</span><div class="mv-bars"><div class="mvb"><i class="mv-bar" style="--c:var(--c-people)" data-w="${g[1] / top * 100}"></i><span>${g[1].toFixed(2)} dB · LPIPS ${g[2].toFixed(3)}</span></div><div class="mvb"><i class="mv-bar" style="--c:var(--c-animal)" data-w="${g[3] / top * 100}"></i><span>${g[3].toFixed(2)} dB · LPIPS ${g[4].toFixed(3)}</span></div></div></div>`).join('') +
      '<div class="mv-legend"><span><i style="--c:var(--c-people)"></i>Posed</span><span><i style="--c:var(--c-animal)"></i>Pose-free</span></div>' +
      '<p class="cap" style="text-align:center">Bars start at 0 dB. Here movers are counted from the masks and people who touch are counted apart, so the groups differ from the Statistics counts.</p>';
    const grow = () => $$('.mv-bar', mvc).forEach(b => { b.style.width = b.dataset.w + '%'; });
    if (reduce) grow(); else new IntersectionObserver(([e], o) => { if (e.isIntersecting) { grow(); o.disconnect(); } }, { threshold: .3 }).observe(mvc);
  }

  /* ---------- licenses ---------- */
  const ls = $('[data-licsum]');
  if (ls) {
    const L = [...new Set(D.map(c => c.lic))].map(l => [l, D.filter(c => c.lic === l).length]).sort((a, b) => b[1] - a[1]);
    ls.innerHTML = L.map(([l, n]) => `<span><b>${n}</b>${l}</span>`).join('');
  }
  const lt = $('[data-lictable]');
  if (lt) lt.innerHTML = '<thead><tr><th>ID</th><th>Clip</th><th>Credit (title, author)</th><th>License</th><th>Source</th></tr></thead><tbody>' +
    D.map(c => `<tr><td>${c.E}</td><td class="nw">${esc(c.name)}</td><td class="attr"><q>${esc(c.title)}</q> by ${esc(c.author)}</td><td><a class="lp" href="${c.licUrl}" target="_blank" rel="noopener">${c.lic}</a></td><td><a href="${c.url}" target="_blank" rel="noopener">Flickr</a></td></tr>`).join('') + '</tbody>';

  /* ---------- BibTeX copy ---------- */
  const cb = $('[data-copybib]');
  if (cb) cb.addEventListener('click', async () => {
    const t = $('[data-bib]').textContent; let done = false;
    try { await navigator.clipboard.writeText(t); done = true; } catch (_) { const r = document.createRange(); r.selectNodeContents($('[data-bib]')); getSelection().removeAllRanges(); getSelection().addRange(r); }
    $('span', cb).textContent = done ? 'Copied' : 'Selected'; setTimeout(() => { $('span', cb).textContent = 'Copy'; }, 1600);
  });

  // nav: nothing marked while the hero is in view
  addEventListener('scroll', () => { if (scrollY < innerHeight * .5) $$('[data-nav] a[aria-current]').forEach(a => a.removeAttribute('aria-current')); }, { passive: true });

  subs.forEach(f => f());
})();
