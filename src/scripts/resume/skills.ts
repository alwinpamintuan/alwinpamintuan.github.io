import { canAnimate, reducedMotion, timing } from './motion';

const viewportPadding = 16;

function headerHeight() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-height'));
}

// Keep the trigger visible when possible. On short screens prioritize the first result.
function revealEvidence(button: HTMLButtonElement, container: HTMLElement, animate: boolean) {
  const rect = container.getBoundingClientRect();
  const overflow = rect.bottom - innerHeight + viewportPadding;
  if (overflow <= 0) return;

  const header = headerHeight();
  const room = Math.max(0, button.getBoundingClientRect().top - header - viewportPadding);
  const link = container.querySelector('details[open] a')?.getBoundingClientRect();
  const reveal = Math.min(rect.top - header, (link?.bottom ?? rect.top) - innerHeight + viewportPadding);
  const top = Math.max(Math.min(room, overflow), reveal);
  if (top > 0) window.scrollBy({ top, behavior: animate ? 'smooth' : 'instant' });
}

document.querySelectorAll<HTMLElement>('.skills').forEach((root) => {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('.skill-trigger')];
  const panels = [...root.querySelectorAll<HTMLDetailsElement>('.skill-evidence')];
  const container = root.querySelector<HTMLElement>('.evidence-panels')!;
  let resize: Animation | undefined;
  let closing: HTMLDetailsElement | undefined;
  const settle = () => {
    resize?.cancel();
    resize = undefined;
    delete container.dataset.resizing;
    if (closing) {
      closing.hidden = true;
      closing.open = false;
      closing.inert = false;
      closing = undefined;
    }
  };
  reducedMotion.addEventListener('change', settle);
  root.addEventListener('keydown', settle);
  container.addEventListener('focusin', settle);

  const status = root.querySelector('.skill-announcement')!;
  let active: HTMLButtonElement | undefined;
  const selectSkill = (button?: HTMLButtonElement, event?: MouseEvent) => {
    const animate = canAnimate(!!event?.detail);
    // Sample an interrupted transition before cancelling it.
    const from = animate ? container.getBoundingClientRect().height : undefined;
    settle();
    active?.setAttribute('aria-expanded', 'false');
    active = button;
    const selectedId = button?.getAttribute('aria-controls');
    for (const panel of panels) {
      if (!button && animate && panel.open) {
        // Keep the content visible during collapse, but out of the tab order.
        closing = panel;
        panel.inert = true;
        continue;
      }
      panel.hidden = panel.id !== selectedId;
      panel.open = !panel.hidden;
    }
    button?.setAttribute('aria-expanded', 'true');
    const count = container.querySelectorAll('details[open] li').length;
    status.textContent = button ? `${count} examples for ${button.dataset.skill}.` : '';

    if (button) revealEvidence(button, container, animate);

    if (from === undefined) return;
    const to = button ? container.getBoundingClientRect().height : 0;
    if (from === to) return settle();
    container.dataset.resizing = '';
    resize = container.animate([{ height: from + 'px' }, { height: to + 'px' }], timing('panel'));
    resize.onfinish = settle;
  };

  const dismiss = (event?: MouseEvent) => {
    const previous = active;
    selectSkill(undefined, event);
    if (previous) {
      previous.focus({ preventScroll: true });
      if (previous.getBoundingClientRect().top < headerHeight())
        previous.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  };
  buttons.forEach((button) => {
    button.hidden = false;
    button.addEventListener('click', (event) => selectSkill(active === button ? undefined : button, event));
  });
  root.querySelectorAll<HTMLElement>('.skill-static').forEach((label) => {
    label.hidden = true;
  });
  panels.forEach((panel) => {
    panel.hidden = true;
    const summary = panel.querySelector('summary');
    if (summary) summary.hidden = true;
    const heading = panel.querySelector<HTMLElement>('.evidence-heading');
    if (heading) heading.hidden = false;
    panel.querySelector<HTMLButtonElement>('.evidence-close')?.addEventListener('click', dismiss);
    panel.querySelectorAll<HTMLAnchorElement>('a').forEach((link) => {
      link.addEventListener('click', () => {
        const url = new URL(link.href);
        if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
        const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
        if (target) {
          selectSkill();
          target.tabIndex = -1;
          target.focus({ preventScroll: true });
        }
      });
    });
  });
  const hint = root.querySelector<HTMLElement>('.skill-hint');
  if (hint) hint.hidden = false;
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && active) {
      event.preventDefault();
      dismiss();
    }
  });
});
