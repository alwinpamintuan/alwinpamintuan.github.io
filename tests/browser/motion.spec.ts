import { expect, test, type Locator } from '@playwright/test';

const moving = (element: Locator) => element.evaluate(node =>
  node.getAnimations({ subtree: true }).some(animation => animation.playState === 'running'));

test('the Projects clock rolls only changed digits and respects reduced motion', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-12T15:59:00Z') });
  await page.clock.pauseAt(new Date('2026-12-12T15:59:59Z'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const clock = page.locator('[data-local-time]');
  const digits = clock.locator('.rolling-digit');
  await expect(clock).toHaveAttribute('aria-label', '23:59');
  await expect(digits).toHaveCount(1);
  await expect(digits.locator('span')).toHaveCSS('animation-name', 'minute-roll');
  await page.clock.runFor(1000);
  await expect(clock).toHaveAttribute('aria-label', '00:00');
  await expect(digits).toHaveCount(4);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.fastForward(60000);
  await expect(clock).toHaveText('00:01');
  expect(await moving(clock)).toBe(false);
});

test('keyboard activation skips motion even with normal motion preferences', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/resume/');
  const theme = page.getByRole('switch');
  await theme.press('Space');
  expect(await moving(theme)).toBe(false);
  const formats = page.locator('.formats');
  await formats.locator('summary').press('Enter');
  await expect(formats.locator('div')).toBeVisible();
  expect(await moving(formats)).toBe(false);
  await page.keyboard.press('Escape');
  expect(await moving(formats)).toBe(false);
  await page.locator('.header-nav a[href="#expertise"]').press('Enter');
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  await expect(page.locator('#expertise')).toBeInViewport();
  await page.goto('/');
  await page.locator('.peek').first().press('Enter');
  const preview = page.getByRole('dialog');
  await expect(preview).toBeVisible();
  expect(await moving(preview)).toBe(false);
});

test('keyboard navigation skips the route crossfade without an unhandled rejection', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.addEventListener('pagereveal', event => {
      if (event.viewTransition) document.documentElement.dataset.transitionStarted = 'true';
    });
  });
  await page.goto('/');
  await page.locator('.career').press('Enter');
  await page.waitForURL('**/resume/');
  await expect(page.locator('html')).not.toHaveAttribute('data-transition-started', 'true');
  expect(errors).toEqual([]);
});

test('résumé preview scrolls to skills, resets on exit and stays still with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const card = page.getByRole('link', { name: 'View résumé' });
  const stack = card.locator('.stack');
  const sheet = card.locator('.sheet');
  const initial = await sheet.evaluate(el => getComputedStyle(el).transform);
  await card.hover();
  await expect.poll(() => sheet.evaluate(el => getComputedStyle(el).transform)).not.toBe(initial);
  const skills = card.locator('.skills');
  if (await skills.count()) {
    await expect.poll(() => skills.evaluate(el => Math.abs(el.getBoundingClientRect().top -
      el.closest('.stack')!.getBoundingClientRect().top))).toBeLessThan(1);
  }
  await page.mouse.move(0, 0);
  await expect(sheet).toHaveCSS('transform', initial);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await card.hover();
  expect(await moving(stack)).toBe(false);
  await expect(sheet).toHaveCSS('transform', initial);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(card.locator('.name')).toBeVisible();
  expect(await sheet.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(150);
});

test('preview reserves image space and fades its backdrop for pointer entry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.evaluate(() => {
    document.addEventListener('transitionrun', event => {
      if (event.target instanceof HTMLElement && event.target.matches('.snapshot') &&
          event.pseudoElement === '::backdrop' && event.propertyName === 'opacity') {
        event.target.dataset.backdropFaded = 'true';
      }
    });
  });
  await page.locator('.peek').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAttribute('data-backdrop-faded', 'true');
  const image = dialog.locator('img');
  await expect.poll(() => image.evaluate((img: HTMLImageElement) =>
    img.naturalWidth > 0 && img.naturalWidth === Number(img.getAttribute('width')) &&
    img.naturalHeight === Number(img.getAttribute('height')))).toBe(true);
});

test('pointer presses respect reduced motion and the split button moves as a unit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/resume/');
  for (const selector of ['.theme-toggle', '.page-menu summary', '.primary-action', '.site-bridge']) {
    const control = page.locator(selector);
    await control.hover();
    await page.mouse.down();
    await expect(control).toHaveCSS('transform', 'none');
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/resume/');
  const group = page.locator('.hero-actions');
  const download = group.locator('.primary-action');
  const arrow = download.locator('span');
  const top = (element: Locator) => element.evaluate(node => node.getBoundingClientRect().top);
  const width = () => group.evaluate(node => node.getBoundingClientRect().width);
  const initialWidth = await width();
  const initialTop = await top(group);
  const arrowOffset = await top(arrow) - initialTop;
  await download.hover();
  await expect.poll(() => top(group)).toBeLessThan(initialTop);
  await group.evaluate(async node => {
    await Promise.all(node.getAnimations({ subtree: true }).map(animation => animation.finished));
  });
  expect(await top(arrow) - await top(group)).toBeCloseTo(arrowOffset);
  await page.mouse.down();
  await expect(download).toHaveCSS('transform', 'none');
  await expect.poll(width).toBeLessThan(initialWidth);
  await page.mouse.move(0, 0);
  await page.mouse.up();
});
