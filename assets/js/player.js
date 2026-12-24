/* Control bar for videos with sound (intro, explainer). Replaces the browser's own bar, whose white line lags behind the dot during a seek:
   here one number paints both. Without JavaScript the browser's bar stays. */
(() => {
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const line = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const SPK = '<path d="M4 9h4l5-4v14l-5-4H4z"/>', ON = svg(`${SPK}<path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" ${line}/>`), OFF = svg(`${SPK}<path d="M16.5 9.5l5 5M21.5 9.5l-5 5" ${line}/>`);
  const FULL = svg(`<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" ${line}/>`);
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  document.querySelectorAll('.explainer').forEach((root) => {
    const v = root.querySelector('video[controls]'); if (!v) return;
    v.controls = false;
    const row = document.createElement('div'); row.className = 'ctl vp-ctl';
    row.innerHTML = `<button type="button" class="ctl-btn" aria-pressed="false" aria-label="Play"><svg class="i-play"><use href="#i-play"/></svg><svg class="i-pause"><use href="#i-pause"/></svg></button>
      <input class="ctl-scrub" type="range" min="0" max="1000" step="1" value="0" aria-label="Seek"><span class="vp-time">0:00</span>
      <button type="button" class="ctl-btn" aria-label="Mute">${ON}</button><button type="button" class="ctl-btn" aria-label="Full screen">${FULL}</button>`;
    root.appendChild(row);
    const [play, mute, full] = row.querySelectorAll('button'), bar = row.querySelector('input'), time = row.querySelector('.vp-time');
    let want = null, drag = false, was = false, raf = 0;   // want = newest seek target (0..1) that the video has not reached
    const paint = (q) => {
      bar.value = String(Math.round(q * 1000)); bar.style.setProperty('--p', `${q * 100}%`);
      if (v.duration) time.textContent = `${mmss(q * v.duration)} / ${mmss(v.duration)}`;
    };
    const now = () => { if (want == null && v.duration) paint(v.currentTime / v.duration); };
    const seek = () => { if (want == null || v.seeking || !v.duration) return; const q = want; if (!drag) want = null; if (Math.abs(q * v.duration - v.currentTime) > .01) v.currentTime = q * v.duration; };
    const loop = () => { now(); if (!v.paused) raf = requestAnimationFrame(loop); };
    const state = () => { const on = !v.paused || (drag && was); play.setAttribute('aria-pressed', String(on)); play.setAttribute('aria-label', on ? 'Pause' : 'Play'); cancelAnimationFrame(raf); loop(); };
    const toggle = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
    const drop = () => { if (!drag) return; drag = false; seek(); if (was) v.play().catch(() => {}); };
    ['play', 'pause', 'ended'].forEach(e => v.addEventListener(e, state));
    ['loadedmetadata', 'seeked'].forEach(e => v.addEventListener(e, () => { seek(); now(); }));
    bar.addEventListener('input', () => {
      if (!drag) { drag = true; was = !v.paused; v.pause(); if (!v.readyState) v.preload = 'auto'; }
      want = bar.value / 1000; paint(want); seek();
    });
    bar.addEventListener('change', drop);
    ['pointerup', 'pointercancel'].forEach(e => bar.addEventListener(e, () => setTimeout(drop)));   // no 'change' comes when the dot returns to its start
    play.addEventListener('click', toggle); v.addEventListener('click', toggle);
    mute.addEventListener('click', () => { v.muted = !v.muted; });
    v.addEventListener('volumechange', () => { mute.innerHTML = v.muted ? OFF : ON; mute.setAttribute('aria-label', v.muted ? 'Unmute' : 'Mute'); });
    full.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();   // iPhone: only the video itself can go full screen
    });
  });
})();
