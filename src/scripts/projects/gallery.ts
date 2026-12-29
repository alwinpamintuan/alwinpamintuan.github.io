import { wireSwipe } from './swipe';
import { wireVideo } from './video';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function readPreview(slot: HTMLElement, index: number) {
  const well = slot.querySelector<HTMLElement>('.well')!;
  const panel = slot.querySelector<HTMLElement>('.snapshot')!;
  return {
    index,
    slot,
    panel,
    well,
    trigger: slot.querySelector<HTMLButtonElement>('.peek')!,
    cover: well.querySelector('img')!,
    image: panel.querySelector('img')!,
    media: panel.querySelector<HTMLElement>('.media')!,
  };
}

type Preview = ReturnType<typeof readPreview>;
const previews = Array.from(document.querySelectorAll<HTMLElement>('.slot'), readPreview);

// Only the artwork moves. Reuse the decoded still while the new panel settles.
function slideArtwork(from: Preview, to: Preview, step: number, offset: string) {
  const previous = document.createElement('div');
  previous.className = 'departing';
  previous.style.backgroundImage = from.media.hasAttribute('data-loading')
    ? from.media.style.backgroundImage
    : `url("${from.image.currentSrc}")`;
  previous.style.setProperty('--offset', offset);
  previous.style.setProperty('--exit', -step * 28 + 'px');
  previous.setAttribute('aria-hidden', 'true');
  to.media.after(previous);
  previous.addEventListener('transitionend', () => previous.remove(), { once: true });
}

// Paging bypasses the card animation. Focus the next trigger so Escape
// returns to the visible project's own button.
function stepFrom(from: Preview, step: number, pointer = false) {
  const next = previews[(from.index + step + previews.length) % previews.length]!;
  const animate = pointer && !reducedMotion.matches;
  const offset = from.media.style.transform || 'translateX(0px)';
  from.panel.dataset.paging = next.panel.dataset.paging = '';
  from.panel.hidePopover();
  next.trigger.focus({ preventScroll: true });
  if (animate) next.media.style.setProperty('--entry', step * 24 + 'px');
  next.panel.showPopover({ source: next.trigger });
  next.panel.querySelector<HTMLButtonElement>(`[data-step="${step}"]`)!.focus({ preventScroll: true });
  if (animate) slideArtwork(from, next, step, offset);
  requestAnimationFrame(() => {
    delete from.panel.dataset.paging;
    delete next.panel.dataset.paging;
  });
}

async function loadStill({ media, image, cover }: Preview) {
  if (image.complete) return;
  // Show the already loaded cover while the full image decodes, or if it fails.
  media.style.backgroundImage = `url("${cover.currentSrc || cover.src}")`;
  media.dataset.loading = '';
  image.loading = 'eager';
  try {
    await image.decode();
    delete media.dataset.loading;
  } catch {
    // Leave the cover in place.
  }
}

function revealTrigger({ trigger, well }: Preview) {
  const key = trigger.getBoundingClientRect();
  const header = document.querySelector('.site-header')!.getBoundingClientRect().bottom;
  if (key.top < header || key.bottom > innerHeight) {
    well.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
}

function measureOrigin({ panel, well, image }: Preview) {
  if (document.documentElement.dataset.input !== 'pointer' || reducedMotion.matches) return;
  const rect = well.getBoundingClientRect();
  const x = rect.left + rect.width / 2 - document.documentElement.clientWidth / 2;
  const y = rect.top + rect.height / 2 - window.innerHeight / 2;
  const width = parseFloat(getComputedStyle(panel).width);
  // Include the controls when fitting a tall panel into a shallow tile.
  const height = Math.min(window.innerHeight, (width * image.height) / image.width + 122);
  const scale = Math.min(0.85, rect.width / width, rect.height / height);
  panel.style.setProperty('--from-card', `translate(${x}px, ${y}px) scale(${scale})`);
}

function keepFocus(panel: HTMLElement, event: KeyboardEvent) {
  const controls = panel.querySelectorAll<HTMLElement>('a, button:not([hidden])');
  const first = controls[0]!;
  const last = controls[controls.length - 1]!;
  if (event.target !== (event.shiftKey ? first : last)) return;
  event.preventDefault();
  (event.shiftKey ? last : first).focus();
}

for (const preview of previews) {
  const { panel, slot, media } = preview;
  const deck = panel.querySelector<HTMLElement>('.deck')!;
  deck.hidden = !deck.querySelector('button');
  wireVideo(slot, panel, media);
  if (previews.length > 1) wireSwipe(panel, reducedMotion, (step) => stepFrom(preview, step, true));

  function settle() {
    media.getAnimations().forEach((animation) => animation.cancel());
    panel.querySelector('.departing')?.remove();
  }
  reducedMotion.addEventListener('change', settle);

  for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-step]')) {
    button.addEventListener('click', (event) =>
      stepFrom(preview, Number(button.dataset.step), event.detail > 0),
    );
  }
  panel.addEventListener('keydown', (event) => {
    settle();
    if (event.key === 'Tab') return keepFocus(panel, event);
    if (previews.length < 2 || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepFrom(preview, event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  panel.addEventListener('beforetoggle', (event) => {
    settle();
    if (event.newState === 'open') void loadStill(preview);
    if (panel.hasAttribute('data-paging')) return;
    // The new card may be offscreen. Reveal it before measuring the return path.
    if (event.newState === 'closed') revealTrigger(preview);
    measureOrigin(preview);
  });
}
