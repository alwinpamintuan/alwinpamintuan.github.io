const allowPreview = matchMedia(
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
);
const previewDelay = 120;

export function wireVideo(slot: HTMLElement, panel: HTMLElement, media: HTMLElement) {
  const source = slot.querySelector<HTMLVideoElement>('.well video');
  if (!source) return;
  wireHover(slot, panel, source);
  const control = panel.querySelector<HTMLButtonElement>('.demo-control');
  if (control) wireDemo(panel, media, source, control);
}

function wireHover(slot: HTMLElement, panel: HTMLElement, video: HTMLVideoElement) {
  const card = video.closest<HTMLAnchorElement>('.frame')!;
  let timer: number | undefined;
  const stop = () => {
    window.clearTimeout(timer);
    video.pause();
    card.classList.remove('previewing', 'playing');
  };
  // The stationary slot includes both the moving link and its preview button.
  slot.addEventListener('pointerenter', (event) => {
    if (!allowPreview.matches || event.pointerType === 'touch') return;
    if (panel.popover && panel.matches(':popover-open')) return;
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
  panel.addEventListener('beforetoggle', stop);
  video.addEventListener('error', stop);
  allowPreview.addEventListener('change', stop);
}

function wireDemo(
  panel: HTMLElement,
  media: HTMLElement,
  source: HTMLVideoElement,
  control: HTMLButtonElement,
) {
  const label = control.querySelector('span')!;
  let player: HTMLVideoElement | undefined;
  function setState(state: 'idle' | 'loading' | 'playing') {
    panel.classList.toggle('demo-active', state === 'playing');
    if (state === 'loading') {
      control.setAttribute('aria-busy', 'true');
      control.setAttribute('aria-label', 'Cancel loading demo');
      label.textContent = 'Cancel';
    } else {
      control.removeAttribute('aria-busy');
      control.removeAttribute('aria-label');
      label.textContent = state === 'playing' ? 'Stop demo' : 'Play demo';
    }
  }

  const stop = () => {
    player?.pause();
    if (player && control.hasAttribute('aria-busy')) {
      // Abort the media request too. Its promise must not affect a later play.
      player.removeAttribute('src');
      player.load();
      player.remove();
      player = undefined;
    }
    setState('idle');
  };
  const unavailable = () => {
    stop();
    control.hidden = true;
    panel.querySelector<HTMLElement>('.demo-error')!.hidden = false;
    panel.querySelector<HTMLElement>('[popovertargetaction="hide"]')!.focus();
  };

  control.addEventListener('click', async () => {
    if (control.hasAttribute('aria-busy') || (player && !player.paused)) {
      stop();
      return;
    }
    // A gallery player costs nothing until requested, including on touch
    // screens where the hover clip never loads.
    if (!player) {
      player = source.cloneNode() as HTMLVideoElement;
      player.muted = true;
      player.addEventListener('ended', stop);
      media.append(player);
    }
    const current = player;
    setState('loading');
    try {
      current.currentTime = 0;
      await current.play();
      if (current !== player || current.paused) return;
      setState('playing');
    } catch (error) {
      if (current !== player) return;
      if (error instanceof DOMException && error.name === 'AbortError') stop();
      else unavailable();
    }
  });
  panel.addEventListener('beforetoggle', stop);
}
