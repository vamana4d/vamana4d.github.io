/* Stop time, pick a move. The base clip (ours at the input cameras) plays to the next stop and pauses there; each move clip starts and ends
   on that same frame, so switching is seamless. Move clips for the next stop are preloaded so a pick starts at once.
   Two sliders: one seeks in the clip (a drag that ends near a dot stops time there), one moves the camera along the picked move. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-pick]').forEach((root) => {
    const C = JSON.parse(root.dataset.pick), stage = root.querySelector('.pick-stage'), base = root.querySelector('.pick-base');
    const bar = root.querySelector('.pick-bar'), seek = root.querySelector('[data-pick-seek]'), camRow = root.querySelector('.pick-cam');
    const cam = root.querySelector('[data-pick-cam]'), play = root.querySelector('[data-pick-play]'), status = root.querySelector('.pick-status');
    const go = root.querySelector('[data-go]'), btns = [...root.querySelectorAll('[data-move]')];
    const names = Object.fromEntries(btns.map(b => [b.dataset.move, b.textContent]));
    base.loop = false; base.muted = true; base.playsInline = true;
    const N = C.n || 128, K = C.k || 1, at = (f) => (f * K + 0.5) / C.fps;  // stops are source frames; the clip has K frames per source frame
    // states: play | paused (anywhere in the clip) | stopped (at a dot) | move | end. last = the move the camera slider belongs to
    let next = 0, state = 'play', onScreen = false, raf = 0, cur = null, last = null, hold = false, drag = null;
    const paths = {};   // stop index -> {move: video}
    const prep = (i) => {
      if (i >= C.stops.length || paths[i]) return;
      paths[i] = {};
      C.moves.forEach((m) => {
        const v = document.createElement('video');
        v.className = 'pick-path'; v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.src = `${C.pre}${String(C.stops[i]).padStart(3, '0')}_${m}.mp4${C.v ? '?v=' + C.v : ''}`;
        v.addEventListener('ended', () => { if (cur === v && drag !== cam) endMove(); }); follow(v);
        stage.insertBefore(v, stage.querySelector('.pick-chip')); paths[i][m] = v;
      });
    };
    const marks = C.stops.map((s, i) => {
      const d = document.createElement('i'); const q = s * K / (N - 1); d.style.left = `calc(8px + (100% - 16px) * ${q})`;   // 8 px = half of the slider thumb
      bar.appendChild(d); return d;
    });
    const say = (t) => { status.textContent = t; };
    const setBtns = (on) => btns.forEach(b => { b.disabled = !on; if (!on) b.setAttribute('aria-pressed', 'false'); });
    const refresh = () => marks.forEach((d, i) => d.classList.toggle('done', i < next || ((state === 'stopped' || state === 'move') && i === next)));
    const to = (v, t) => {   // seek; while one seek runs, only the newest target is kept
      v._t = t; if (v.seeking || !v.readyState) return;
      v.currentTime = t; v._t = null;
    };
    const follow = (v) => ['seeked', 'loadedmetadata'].forEach(e => v.addEventListener(e, () => { if (v._t != null) to(v, v._t); }));
    const paint = (el, f) => { el.value = String(f); el.style.setProperty('--p', `${el.value / el.max * 100}%`); };
    const forget = () => { last = null; camRow.hidden = true; };
    follow(base);
    const stopAt = (i) => {
      base.pause(); to(base, at(C.stops[i])); state = 'stopped'; next = i; forget();
      root.classList.add('stopped'); setBtns(true); prep(i); prep(i + 1);
      go.hidden = false; go.textContent = 'Continue'; say('Time stopped. Pick a camera move.'); refresh();
    };
    const hideMove = () => { if (cur) { const v = cur; v.classList.remove('on'); setTimeout(() => { if (cur !== v) v.pause(); }, 260); } cur = null; };
    const endMove = () => {
      paint(cam, cam.max); hideMove(); state = 'stopped'; btns.forEach(b => b.setAttribute('aria-pressed', 'false'));
      say('Back where time stopped. Pick another move, or continue.');
    };
    const pick = (m) => {
      if (state !== 'stopped' && state !== 'move') return;
      const v = paths[next] && paths[next][m]; if (!v) return;
      if (cur && cur !== v) cur.classList.remove('on');
      cur = last = v; state = 'move'; hold = false; v._t = null; v.currentTime = 0; v.play().catch(() => {}); v.classList.add('on'); camRow.hidden = false; paint(cam, 0);
      btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.move === m)));
      say(`${names[m]}. Time is frozen; only the camera moves.`);
    };
    const resume = () => {
      hideMove(); forget(); root.classList.remove('stopped'); setBtns(false);
      if (state === 'stopped' || state === 'move') next += 1;
      state = 'play'; go.hidden = true; refresh();
      say(next < C.stops.length ? 'Plays to the next stop.' : 'Plays to the end.');
      base.play().catch(() => {}); loop();
    };
    const restart = () => { next = 0; state = 'play'; to(base, 0); resume(); };
    const loop = () => {
      cancelAnimationFrame(raf);
      const f = () => {
        if (drag !== seek && base._t == null && !base.seeking) paint(seek, state === 'stopped' || state === 'move' ? C.stops[next] * K : Math.floor(base.currentTime * C.fps));
        if (cur && drag !== cam && cur._t == null && !cur.seeking) paint(cam, Math.floor(cur.currentTime * C.fps));
        const on = state === 'play' || (state === 'move' && !hold);
        if ((play.getAttribute('aria-pressed') === 'true') !== on) { play.setAttribute('aria-pressed', String(on)); play.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
        if (state === 'play' && !drag && base._t == null && !base.seeking && next < C.stops.length && base.currentTime >= at(C.stops[next]) - 0.5 / C.fps) stopAt(next);
        if (onScreen) raf = requestAnimationFrame(f);
      };
      raf = requestAnimationFrame(f);
    };
    base.addEventListener('ended', () => {
      if (drag) return;
      state = 'end'; go.hidden = false; go.textContent = 'Play again'; say('End of the clip.'); refresh();
    });
    // clip slider: leaves the stop, shows that frame; on release it goes on if it was playing, else it stays there
    let was = false;
    const pauseAt = (f) => {
      hideMove(); forget(); base.pause(); state = 'paused'; root.classList.remove('stopped'); setBtns(false);
      const i = C.stops.findIndex(s => s * K > f); next = i < 0 ? C.stops.length : i; prep(next);
      go.hidden = false; go.textContent = 'Continue'; say('Paused. Continue, or drag to a dot to stop time there.'); refresh();
    };
    const near = (f, d) => C.stops.findIndex(s => Math.abs(s * K - f) <= d);
    const grab = (el, playing) => { if (drag !== el) { drag = el; was = playing; } };
    let mouse = false;
    [seek, cam].forEach(el => {
      el.addEventListener('pointerdown', () => { mouse = true; }); el.addEventListener('keydown', () => { mouse = false; });
      ['pointerup', 'pointercancel'].forEach(e => el.addEventListener(e, () => setTimeout(() => { if (drag === el) el.dispatchEvent(new Event('change')); })));   // no 'change' comes when the dot returns to its start
    });
    seek.addEventListener('input', () => {
      grab(seek, state === 'play'); const f = Number(seek.value); paint(seek, f); pauseAt(f); to(base, (f + .5) / C.fps);
    });
    seek.addEventListener('change', () => {
      if (drag !== seek) return;
      drag = null; const f = Number(seek.value), i = near(f, mouse ? 4 : 0); mouse = false;   // arrow keys: only the exact frame
      if (i >= 0) stopAt(i); else if (was) resume();
    });
    // camera slider: the frozen moment seen from any place on the picked path
    cam.addEventListener('input', () => {
      if (!last) return;
      grab(cam, state === 'move' && !hold); const f = Number(cam.value); paint(cam, f);
      cur = last; state = 'move'; hold = true; cur.pause(); cur.classList.add('on'); to(cur, (f + .5) / C.fps);
      btns.forEach(b => b.setAttribute('aria-pressed', String(paths[next][b.dataset.move] === cur)));
    });
    cam.addEventListener('change', () => {
      if (drag !== cam) return;
      drag = null; mouse = false; if (was && cam.value !== cam.max) { hold = false; cur.play().catch(() => {}); }
    });
    play.addEventListener('click', () => {
      if (state === 'play') pauseAt(Math.floor(base.currentTime * C.fps));
      else if (state === 'move') { hold = !hold; if (hold) cur.pause(); else cur.play().catch(() => {}); }
      else go.click();
    });
    btns.forEach(b => b.addEventListener('click', () => pick(b.dataset.move)));
    go.addEventListener('click', () => (state === 'end' ? restart() : resume()));
    go.hidden = !reduce; if (reduce) { go.textContent = 'Play'; state = 'paused'; say('Press play. The clip stops at three moments.'); }
    new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) {
        if (!base.src) base.src = base.dataset.src; prep(Math.max(0, next));
        if (state === 'play') base.play().catch(() => {});
        if (state === 'move' && cur && !hold) cur.play().catch(() => {});
        loop();
      } else { base.pause(); if (cur) cur.pause(); cancelAnimationFrame(raf); }
    }, { threshold: 0.35 }).observe(stage);
  });
})();
