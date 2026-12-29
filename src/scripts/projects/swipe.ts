export function wireSwipe(panel: HTMLElement, reducedMotion: MediaQueryList, page: (step: number) => void) {
  const stage = panel.querySelector<HTMLElement>('.stage')!;
  const media = stage.querySelector<HTMLElement>('.media')!;
  let start: PointerEvent | undefined;
  let sample: PointerEvent;
  let last: PointerEvent;
  let horizontal = false;
  let width = 0;

  function reset(snapBack = false) {
    start = undefined;
    horizontal = false;
    media.toggleAttribute('data-rebound', snapBack);
    media.style.transform = '';
  }

  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    if (!event.isPrimary) return reset();
    start = sample = last = event;
    width = stage.clientWidth;
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    if (!horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.25) return reset();
      horizontal = true;
      media.removeAttribute('data-rebound');
      stage.querySelector('.departing')?.remove();
    }
    // Track recent velocity so a pause or reversal defeats an earlier flick.
    if (event.timeStamp - sample.timeStamp > 80) sample = last;
    last = event;
    if (reducedMotion.matches) return;
    const limit = width * 0.32;
    media.style.transform = `translateX(${limit * Math.tanh(dx / limit)}px)`;
  });
  // A native fling can swallow the next tap (including Close). Claim only a
  // horizontal, single-finger swipe, leaving vertical scrolling and zoom native.
  stage.addEventListener(
    'touchmove',
    (event) => {
      if (horizontal && event.cancelable && event.touches.length === 1) event.preventDefault();
    },
    { passive: false },
  );
  stage.addEventListener('pointerup', (event) => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.clientX;
    const velocity = (event.clientX - sample.clientX) / Math.max(1, event.timeStamp - sample.timeStamp);
    const flick = Math.abs(dx) >= 18 && velocity * Math.sign(dx) > 0.25;
    if (horizontal && (Math.abs(dx) >= width * 0.2 || flick)) {
      page(dx < 0 ? 1 : -1);
    } else reset(true);
  });
  const cancel = (event: PointerEvent) => {
    if (event.pointerId === start?.pointerId) reset(true);
  };
  stage.addEventListener('pointercancel', cancel);
  stage.addEventListener('lostpointercapture', cancel);
  panel.addEventListener('beforetoggle', () => reset());
  reducedMotion.addEventListener('change', () => reset());
}
