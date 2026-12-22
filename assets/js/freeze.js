/* Time-freeze badge: while a clip is in frozen time (the input stops, the camera moves), a soft snowflake and
   "Time freeze" sit at the top right of that video. Intervals per clip come from window.FREEZE (freeze-data.js).
   Works for every <video>, also ones added later or whose source changes (patterns, tabs, lightbox, ring, pick-a-move). */
(() => {
  const F = window.FREEZE || {};
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V2M9.3 20.4l2.7-2.8 2.7 2.8M3.34 17l17.32-10M3.38 13.86l3.77.94-1.07 3.74M3.34 7l17.32 10M6.08 5.46l1.07 3.74-3.77.94M14.7 3.6 12 6.4 9.3 3.6M20.62 10.14l-3.77-.94 1.07-3.74M17.92 18.54l-1.07-3.74 3.77-.94"/></svg>';
  const S = new WeakMap();   // video -> { iv: intervals or null, badge, on }

  const clip = (v) => { const m = (v.currentSrc || v.getAttribute('src') || '').split(/[?#]/)[0].match(/([^/]+)\.mp4$/i); return m ? m[1] : ''; };
  const frozen = (iv, t) => iv.some(([a, b]) => t >= a && t < b + 0.02);
  const visible = (v) => {
    if (!v.isConnected || !v.offsetWidth) return false;
    const cs = getComputedStyle(v); return cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.5;
  };
  const place = (v, b) => {
    const host = v.parentElement;
    if (getComputedStyle(host).position === 'static') host.classList.add('fz-host');
    const w = v.offsetWidth, fs = Math.max(9.5, Math.min(15, w * 0.022)), pad = Math.round(Math.max(6, Math.min(16, w * 0.022)));
    b.style.setProperty('--fz', fs.toFixed(1) + 'px');
    b.classList.toggle('fz-mini', w < 150);   // tiny tiles (phone gallery): the snowflake alone, so the input inset stays clear
    b.style.top = (v.offsetTop + pad) + 'px';
    b.style.right = (host.clientWidth - v.offsetLeft - w + pad) + 'px';
  };
  const update = (v, t) => {
    const s = S.get(v); if (!s) return;
    const on = !!s.iv && frozen(s.iv, t == null ? v.currentTime : t) && visible(v);
    if (on === s.on) return;
    s.on = on;
    if (on && !s.badge) {
      s.badge = document.createElement('span'); s.badge.className = 'fz-badge'; s.badge.setAttribute('aria-hidden', 'true');
      s.badge.innerHTML = ICON + '<span>Time freeze</span>';
    }
    if (on) {
      if (s.badge.parentElement !== v.parentElement) v.parentElement.appendChild(s.badge);   // appended last: never shifts :nth-child layouts
      place(v, s.badge); void s.badge.offsetWidth;   // start the fade from the hidden state
    }
    s.badge && s.badge.classList.toggle('on', on);
  };
  // per-frame updates only while the video plays (vamana.js pauses everything off screen)
  const loop = (v) => {
    const s = S.get(v); if (!s || !s.iv || s.loop || v.paused) return;
    s.loop = true;
    const step = (now, meta) => {
      if (v.paused || !s.iv) { s.loop = false; update(v); return; }
      update(v, meta && meta.mediaTime);
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(step); else requestAnimationFrame(step);
  };
  const refresh = (v) => {
    const s = S.get(v); s.iv = F[clip(v)] || null; s.on = null; update(v); loop(v);
  };
  const attach = (v) => {
    if (S.has(v)) return;
    S.set(v, { iv: null, badge: null, on: false, loop: false });
    ['loadedmetadata', 'emptied'].forEach((e) => v.addEventListener(e, () => refresh(v)));
    ['seeked', 'seeking', 'timeupdate', 'pause'].forEach((e) => v.addEventListener(e, () => update(v)));
    v.addEventListener('play', () => { update(v); loop(v); });
    refresh(v);
  };

  document.querySelectorAll('video').forEach(attach);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes') {   // a new source: new intervals; a class change (pick-a-move shows / hides a path): visibility
        if (m.target.tagName === 'VIDEO') { attach(m.target); m.attributeName === 'src' ? refresh(m.target) : update(m.target); }
        continue;
      }
      m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if (n.tagName === 'VIDEO') attach(n); else n.querySelectorAll && n.querySelectorAll('video').forEach(attach);
      });
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'class'] });
  // layout changes move the video box: re-place the badges that are showing
  addEventListener('resize', () => document.querySelectorAll('.fz-badge.on').forEach((b) => {
    const v = [...b.parentElement.querySelectorAll('video')].find((x) => S.get(x) && S.get(x).badge === b); v && place(v, b);
  }));
})();
