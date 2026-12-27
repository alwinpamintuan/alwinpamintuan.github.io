const allowPreview = matchMedia(
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
);
const previewDelay = 120;
for (const video of document.querySelectorAll<HTMLVideoElement>('.well video')) {
  const card = video.closest<HTMLAnchorElement>('.frame')!;
  const slot = card.closest<HTMLElement>('.slot')!;
  const snapshot = slot.querySelector<HTMLElement>('.snapshot')!;
  let timer: number | undefined;
  const stop = () => {
    window.clearTimeout(timer);
    video.pause();
    card.classList.remove('previewing', 'playing');
  };
  // The stationary slot includes both the moving link and its preview button.
  slot.addEventListener('pointerenter', (event) => {
    if (!allowPreview.matches || event.pointerType === 'touch') return;
    if (snapshot.popover && snapshot.matches(':popover-open')) return;
    // Keep the cover in place until the pointer settles and playback starts.
    card.classList.add('previewing');
    timer = window.setTimeout(async () => {
      try {
        video.currentTime = 0;
        await video.play();
        if (!video.paused) card.classList.add('playing');
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) stop();
      }
    }, previewDelay);
  });
  slot.addEventListener('pointerleave', stop);
  slot.addEventListener('pointercancel', stop);
  snapshot.addEventListener('beforetoggle', stop);
  video.addEventListener('error', stop);
  allowPreview.addEventListener('change', stop);
}

// Measure on both edges so a preview returns to its card even after scrolling.
for (const snapshot of document.querySelectorAll<HTMLElement>('.snapshot')) {
  const well = snapshot.closest('.slot')!.querySelector<HTMLElement>('.well')!;
  const image = snapshot.querySelector('img')!;
  snapshot.addEventListener('beforetoggle', () => {
    if (document.documentElement.dataset.input !== 'pointer') return;
    const rect = well.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - document.documentElement.clientWidth / 2;
    const y = rect.top + rect.height / 2 - window.innerHeight / 2;
    const width = parseFloat(getComputedStyle(snapshot).width);
    const height = Math.min(window.innerHeight, (width * image.height) / image.width);
    const scale = Math.min(0.85, rect.width / width, rect.height / height);
    snapshot.style.setProperty('--from-card', `translate(${x}px, ${y}px) scale(${scale})`);
  });
}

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
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
  });
  const tick = () => {
    const now = new Date();
    clock.dateTime = now.toISOString();
    const previous = clock.textContent || manila.format(now.getTime() - minute);
    renderTime(clock, previous, manila.format(now));
    clock.hidden = false;
    window.setTimeout(tick, minute - (now.getTime() % minute));
  };
  tick();
}
