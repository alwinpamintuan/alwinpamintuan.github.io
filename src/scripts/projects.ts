import './projects/clock';
import './projects/gallery';

const backToTop = document.querySelector<HTMLAnchorElement>('.site-footer .back-to-top');

if (backToTop) {
  const updateBackToTop = (): void => {
    const footerFocused = document.activeElement?.closest('.site-footer');
    backToTop.hidden = window.scrollY < 48 && !footerFocused;
  };

  backToTop.title = 'Back to top';
  // Avoid a synchronous scroll position read while fonts and the clock are loading.
  backToTop.hidden = true;
  window.addEventListener('pageshow', updateBackToTop);
  window.addEventListener('scroll', updateBackToTop, { passive: true });
  window.addEventListener('resize', updateBackToTop);
  document.addEventListener('focusin', updateBackToTop);
}
