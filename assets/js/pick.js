/* Stop time, pick a move. The base clip (ours at the input cameras) plays to the next stop and pauses there; each move clip starts and ends
   on that same frame, so switching is seamless. Move clips for the next stop are preloaded so a pick starts at once. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-pick]').forEach((root) => {
    const C = JSON.parse(root.dataset.pick), stage = root.querySelector('.pick-stage'), base = root.querySelector('.pick-base');
    const bar = root.querySelector('.pick-bar'), head = root.querySelector('.pick-head'), status = root.querySelector('.pick-status');
    const go = root.querySelector('[data-go]'), btns = [...root.querySelectorAll('[data-move]')];
    const names = Object.fromEntries(btns.map(b => [b.dataset.move, b.textContent]));
    base.loop = false; base.muted = true; base.playsInline = true;
    const N = C.n || 128, K = C.k || 1, at = (f) => (f * K + 0.5) / C.fps;  // stops are source frames; the clip has K frames per source frame
    let next = 0, state = 'play', onScreen = false, raf = 0, cur = null;
    const paths = {};   // stop index -> {move: video}
    const prep = (i) => {
      if (i >= C.stops.length || paths[i]) return;
      paths[i] = {};
      C.moves.forEach((m) => {
        const v = document.createElement('video');
        v.className = 'pick-path'; v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.src = `${C.pre}${String(C.stops[i]).padStart(3, '0')}_${m}.mp4${C.v ? '?v=' + C.v : ''}`;
        v.addEventListener('ended', () => { if (cur === v) endMove(); });
        stage.insertBefore(v, stage.querySelector('.pick-chip')); paths[i][m] = v;
      });
    };
    const marks = C.stops.map((s, i) => {
      const d = document.createElement('i'); d.style.left = (s * K / (N - 1)) * 100 + '%'; d.title = `Stop ${i + 1}`;
      d.addEventListener('click', () => jump(i)); bar.appendChild(d); return d;
    });
    const say = (t) => { status.textContent = t; };
    const setBtns = (on) => btns.forEach(b => { b.disabled = !on; if (!on) b.setAttribute('aria-pressed', 'false'); });
    const refresh = () => marks.forEach((d, i) => d.classList.toggle('done', i < next || (state !== 'play' && i === next)));
    const stopAt = (i) => {
      base.pause(); base.currentTime = at(C.stops[i]); state = 'stopped'; next = i;
      root.classList.add('stopped'); setBtns(true); prep(i); prep(i + 1);
      go.hidden = false; go.textContent = 'Continue'; say('Time stopped. Pick a camera move.'); refresh();
    };
    const hideMove = () => { if (cur) { const v = cur; v.classList.remove('on'); setTimeout(() => { if (cur !== v) v.pause(); }, 260); } cur = null; };
    const endMove = () => {
      hideMove(); state = 'stopped'; btns.forEach(b => b.setAttribute('aria-pressed', 'false'));
      say('Back where time stopped. Pick another move, or continue.');
    };
    const pick = (m) => {
      if (state === 'play') return;
      const v = paths[next] && paths[next][m]; if (!v) return;
      if (cur && cur !== v) cur.classList.remove('on');
      cur = v; state = 'move'; v.currentTime = 0; v.play().catch(() => {}); v.classList.add('on');
      btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.move === m)));
      say(`${names[m]}. Time is frozen; only the camera moves.`);
    };
    const resume = () => {
      hideMove(); root.classList.remove('stopped'); setBtns(false);
      if (state !== 'play') next += 1;
      state = 'play'; go.hidden = true; refresh();
      say(next < C.stops.length ? 'Plays to the next stop.' : 'Plays to the end.');
      base.play().catch(() => {}); loop();
    };
    const jump = (i) => { hideMove(); stopAt(i); };
    const restart = () => { next = 0; state = 'play'; base.currentTime = 0; resume(); };
    const loop = () => {
      cancelAnimationFrame(raf);
      const f = () => {
        if (base.duration) head.style.transform = `scaleX(${Math.min(1, base.currentTime / base.duration)})`;
        if (state === 'play' && next < C.stops.length && base.currentTime >= at(C.stops[next]) - 0.5 / C.fps) stopAt(next);
        if (onScreen) raf = requestAnimationFrame(f);
      };
      raf = requestAnimationFrame(f);
    };
    base.addEventListener('ended', () => {
      state = 'end'; go.hidden = false; go.textContent = 'Play again'; say('End of the clip.'); refresh();
    });
    btns.forEach(b => b.addEventListener('click', () => pick(b.dataset.move)));
    go.addEventListener('click', () => (state === 'end' ? restart() : resume()));
    go.hidden = !reduce; if (reduce) { go.textContent = 'Play'; state = 'stopped'; next = -1; say('Press play. The clip stops at three moments.'); }
    new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) {
        if (!base.src) base.src = base.dataset.src; prep(Math.max(0, next));
        if (state === 'play') base.play().catch(() => {});
        if (state === 'move' && cur) cur.play().catch(() => {});
        loop();
      } else { base.pause(); if (cur) cur.pause(); cancelAnimationFrame(raf); }
    }, { threshold: 0.35 }).observe(stage);
  });
})();
