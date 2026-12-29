import { disclosure } from './disclosure';

const header = document.querySelector<HTMLElement>('.site-header');
const menu = header?.querySelector<HTMLDetailsElement>('.page-menu');
const navigation = header?.querySelector<HTMLElement>('[data-section-nav]');
const links = navigation ? [...navigation.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')] : [];
const destinations = links.map((link) => document.getElementById(link.hash.slice(1)));
const compact = matchMedia('(max-width: 1000px)');
let scheduled = false;

const update = (): void => {
  scheduled = false;
  if (!header || !destinations.length) return;
  const maximumY = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const remainingScroll = Math.max(0, maximumY - scrollY);
  const headerBottom = header.getBoundingClientRect().bottom;
  const contentBottom = destinations.at(-1)?.getBoundingClientRect().bottom ?? innerHeight;
  const visibleCenter = Math.min(innerHeight / 2, (headerBottom + contentBottom) / 2);
  const readingLine = Math.max(headerBottom + 24, visibleCenter - remainingScroll);
  let current = -1;
  destinations.forEach((section, index) => {
    if (section && section.getBoundingClientRect().top <= readingLine + 1) current = index;
  });
  // The last anchors may be clamped to the maximum scroll position.
  const anchorIndex = links.findIndex((link) => link.hash === location.hash);
  const anchor = destinations[anchorIndex];
  if (anchor) {
    const margin = parseFloat(getComputedStyle(anchor).scrollMarginTop) || 0;
    const targetY = anchor.getBoundingClientRect().top + scrollY - margin;
    const nativeY = Math.min(maximumY, Math.max(0, targetY));
    if (Math.abs(scrollY - nativeY) <= 2) current = anchorIndex;
  }
  links.forEach((link, index) => {
    if (link.hasAttribute('aria-current') === (index === current)) return;
    if (index === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
};

const schedule = (): void => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(update);
};

if (header && menu && navigation) {
  window.addEventListener('pageshow', schedule);
  document.addEventListener('scroll', schedule, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(schedule).observe(header);
  header.dataset.navigationEnhanced = '';
  const setMenu = disclosure(menu, navigation, () => compact.matches);
  const resetMenu = (): void => {
    setMenu(!compact.matches);
    schedule();
  };
  resetMenu();
  compact.addEventListener('change', resetMenu);
  void document.fonts.ready.then(schedule);
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('hashchange', schedule);
  links.forEach((link, index) => {
    link.addEventListener('click', (event) => {
      if (!compact.matches) return;
      setMenu(false, event.detail > 0);
      if (event.detail === 0)
        requestAnimationFrame(() => {
          const destination = destinations[index];
          if (destination) {
            destination.tabIndex = -1;
            destination.focus({ preventScroll: true });
          }
        });
    });
  });
}
