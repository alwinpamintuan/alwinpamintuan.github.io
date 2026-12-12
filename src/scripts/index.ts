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

function renderTime(clock: HTMLTimeElement, previous: string, current: string) {
  let delay = 0;
  const digits = [...current].map((char, i) => {
    if (char === previous[i]) return char;

    const digit = document.createElement('span');
    digit.className = 'rolling-digit';
    digit.dataset.before = previous[i];
    digit.style.setProperty('--digit-delay', delay + 'ms');
    delay += 35;

    const value = document.createElement('span');
    value.textContent = char;
    digit.append(value);
    return digit;
  });
  clock.setAttribute('aria-label', current);
  clock.replaceChildren(...digits);
}

const clock = document.querySelector<HTMLTimeElement>('[data-local-time]');
if (clock) {
  const minute = 60_000;
  const manila = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit',
  });
  const tick = () => {
    const now = new Date();
    clock.dateTime = now.toISOString();
    const previous = clock.textContent || manila.format(now.getTime() - minute);
    renderTime(clock, previous, manila.format(now));
    clock.hidden = false;
    window.setTimeout(tick, minute - now.getTime() % minute);
  };
  tick();
}
