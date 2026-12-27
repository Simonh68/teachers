// One-based slide numbers. Preview locally, then use the deck's normal navigation once.
function bindSlideSeek(bar, count, read, navigate) {
  const fill = bar.querySelector('.progress-fill');
  const tip = bar.querySelector('.slide-seek-tip');
  let pointer = null;
  bar.setAttribute('aria-valuemin', '1');
  bar.setAttribute('aria-valuemax', String(count));
  const clamp = n => Math.max(1, Math.min(count, n));
  function render(n) {
    const ratio = count > 1 ? (n - 1) / (count - 1) : 1;
    bar.style.setProperty('--seek-at', (ratio * 100) + '%');
    fill.style.width = (ratio * 100) + '%';
    bar.setAttribute('aria-valuenow', String(n));
    bar.setAttribute('aria-valuetext', 'שקף ' + n + ' מתוך ' + count);
    tip.textContent = n + ' / ' + count;
  }
  function target(e) {
    const box = bar.getBoundingClientRect();
    return clamp(1 + Math.round((e.clientX - box.left) / Math.max(1, box.width) * (count - 1)));
  }
  function jump(n) {
    if (n !== read()) navigate(n);
    render(read());
  }
  function cancel() {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    bar.classList.remove('is-seeking');
    if (bar.hasPointerCapture(id)) bar.releasePointerCapture(id);
    render(read());
  }
  bar.addEventListener('pointerdown', e => {
    if (pointer !== null || !e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    if (e.pointerType === 'mouse') bar.focus({preventScroll:true});
    bar.classList.add('is-seeking');
    render(target(e));
  });
  bar.addEventListener('pointermove', e => {
    if (pointer === e.pointerId) render(target(e));
  });
  bar.addEventListener('pointerup', e => {
    if (pointer !== e.pointerId) return;
    const n = target(e);
    cancel();
    jump(n);
  });
  for (const name of ['pointercancel', 'lostpointercapture']) {
    bar.addEventListener(name, e => { if (pointer === e.pointerId) cancel(); });
  }
  window.addEventListener('blur', cancel);
  document.addEventListener('visibilitychange', cancel);
  bar.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') { cancel(); return; }
    const n = read();
    const keys = {Home:1, End:count, ArrowRight:n+1, ArrowDown:n+1,
      ArrowLeft:n-1, ArrowUp:n-1, PageDown:n+10, PageUp:n-10};
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    cancel();
    jump(clamp(keys[e.key]));
  });
  return n => { if (pointer === null) render(n); };
}
