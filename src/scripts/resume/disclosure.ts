import { canAnimate, reducedMotion, timing } from './motion';

/** Keep native details semantics and no-script behavior. Only defer closing while the exit plays. */
export function disclosure(details: HTMLDetailsElement, panel: HTMLElement, enabled = () => true) {
  const trigger = details.querySelector('summary')!;
  let animation: Animation | undefined;
  let requested = details.open;
  const settle = () => {
    animation?.cancel();
    animation = undefined;
    details.open = requested;
    panel.inert = false;
    delete details.dataset.closing;
  };
  const set = (open: boolean, pointer = false) => {
    if (open === requested && animation && pointer) return;
    requested = open;
    if (!canAnimate(pointer) || (!details.open && !open)) {
      settle();
      return;
    }

    const closed = { transform: 'translateY(-6px) scale(.97)', opacity: '0' };
    const shown = { transform: 'translateY(0px) scale(1)', opacity: '1' };
    const style = animation && getComputedStyle(panel);
    const from = style ? { transform: style.transform, opacity: style.opacity } : open ? closed : shown;
    animation?.cancel();
    details.open = true;
    details.toggleAttribute('data-closing', !open);
    panel.inert = !open;
    const rect = trigger.getBoundingClientRect();
    panel.style.transformOrigin = rect.left + rect.width / 2 - panel.getBoundingClientRect().left + 'px 0';
    animation = panel.animate([from, open ? shown : closed], {
      ...timing(open ? 'menu' : 'press'),
      fill: 'both',
    });
    animation.onfinish = settle;
  };
  trigger.addEventListener('click', (event) => {
    if (!enabled()) return;
    event.preventDefault();
    set(!requested, event.detail > 0);
  });
  reducedMotion.addEventListener('change', () => {
    if (animation) settle();
  });
  document.addEventListener('keydown', (event) => {
    if (!enabled() || !details.open) return;
    if (event.key === 'Escape') {
      set(false);
      trigger.focus();
    } else if (animation) settle();
  });
  document.addEventListener('click', (event) => {
    if (enabled() && requested && event.target instanceof Node && !details.contains(event.target))
      set(false, event.detail > 0);
  });
  return set;
}
