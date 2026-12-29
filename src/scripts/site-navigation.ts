export {};
const root = document.documentElement;

document.addEventListener(
  'keydown',
  () => {
    root.dataset.input = 'keyboard';
  },
  true,
);
document.addEventListener(
  'pointerdown',
  () => {
    root.dataset.input = 'pointer';
  },
  true,
);
document.addEventListener(
  'click',
  (event) => {
    root.dataset.input = event.detail > 0 ? 'pointer' : 'keyboard';
  },
  true,
);
window.addEventListener('pageswap', (event) => {
  const transition = event.viewTransition;
  if (!transition || root.dataset.input === 'pointer') return;
  // skipTransition() rejects ready when the browser has not captured the page yet.
  void transition.ready.catch((error) => {
    if (error.name !== 'AbortError') throw error;
  });
  transition.skipTransition();
});

const header = document.querySelector<HTMLElement>('.site-header');
if (header) {
  // Use the browser's layout result instead of measuring the page at startup.
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(([entry]) => {
      const height = entry?.borderBoxSize?.[0]?.blockSize;
      if (height) root.style.setProperty('--site-header-height', height + 'px');
    }).observe(header, { box: 'border-box' });
  }
  const sync = () => {
    const scrolled = String(scrollY > 8);
    if (header.dataset.scrolled !== scrolled) header.dataset.scrolled = scrolled;
  };
  window.addEventListener('pageshow', sync);
  document.addEventListener('scroll', sync, { passive: true });
}
