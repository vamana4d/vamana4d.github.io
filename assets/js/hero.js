/* Hero play-freeze: a thin time bar with the frozen stretches marked, and a chip that says when time is stopped. */
(() => {
  document.querySelectorAll('[data-freeze]').forEach((pair) => {
    const F = JSON.parse(pair.dataset.freeze), scope = pair.closest('[data-state]');
    const segs = pair.querySelector('.ht-segs'), head = pair.querySelector('.ht-head'), chip = pair.querySelector('[data-tchip]');
    const lead = () => pair.querySelector('video');
    let drawn = '', frozen = null, on = false, raf = 0;
    const draw = (clip, dur) => {
      segs.innerHTML = F[clip].map(([a, b]) => `<i style="left:${(a / dur) * 100}%;width:${((b - a) / dur) * 100}%"></i>`).join('');
      drawn = clip + dur;
    };
    const tick = () => {
      const v = lead(), clip = scope && scope._st ? scope._st.clip : Object.keys(F)[0];
      if (v && v.duration) {
        if (drawn !== clip + v.duration) draw(clip, v.duration);
        const t = v.currentTime; head.style.transform = `scaleX(${t / v.duration})`;
        const f = F[clip].some(([a, b]) => t >= a && t < b);
        if (f !== frozen) { frozen = f; chip.classList.toggle('frozen', f); chip.textContent = f ? 'Time stopped, camera moves' : 'Time plays'; }
      }
      if (on) raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(tick); }).observe(pair);
  });
})();
