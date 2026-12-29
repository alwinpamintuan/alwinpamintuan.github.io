export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export function canAnimate(pointer: boolean) {
  return pointer && !reducedMotion.matches && typeof Element.prototype.animate === 'function';
}

/** CSS optimizers can serialize the same time as 180ms or .18s. WAAPI takes milliseconds. */
export function timing(token: 'menu' | 'panel' | 'press') {
  const css = getComputedStyle(document.documentElement);
  const value = css.getPropertyValue('--motion-' + token).trim();
  return {
    duration: parseFloat(value) * (value.endsWith('ms') ? 1 : 1000),
    easing: css.getPropertyValue('--ease').trim(),
  };
}
