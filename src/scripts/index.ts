const backToTop = document.querySelector<HTMLAnchorElement>('.site-footer .back-to-top');

if (backToTop) {
  const updateBackToTop = (): void => {
    const footerFocused = document.activeElement?.closest('.site-footer');
    backToTop.hidden = window.scrollY < 48 && !footerFocused;
  };

  backToTop.title = 'Back to top';
  window.addEventListener('scroll', updateBackToTop, { passive: true });
  window.addEventListener('resize', updateBackToTop);
  document.addEventListener('focusin', updateBackToTop);
  updateBackToTop();
}

const clock = document.querySelector<HTMLTimeElement>('[data-local-time]');
if (clock) {
  const manila = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit',
  });
  const tick = () => {
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = manila.format(now);
    clock.hidden = false;
    window.setTimeout(tick, 60000 - now.getTime() % 60000);
  };
  tick();
}
