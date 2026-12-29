import { test, expect, type Route } from '@playwright/test';
import { cards } from '../support/projects.ts';

test('project demos play on hover, stop on exit and respect preference changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  for (const { name, preview } of cards) {
    if (!preview.video) continue;
    const card = page.getByRole('link', { name, exact: true });
    const video = card.locator('video');
    await expect(video).toHaveAttribute('src', preview.video);
    await expect(video).toHaveJSProperty('paused', true);
    await card.hover();
    await expect(video).toHaveCSS('opacity', '1');
    await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0.3);
    await page.mouse.move(0, 0);
    await expect(video).toHaveJSProperty('paused', true);
    await expect(video).toHaveCSS('opacity', '0');
    await card.hover();
    await expect(video).toHaveJSProperty('paused', false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(video).toHaveJSProperty('paused', true);
    await expect(video).toHaveCSS('opacity', '0');
    await page.mouse.move(0, 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
});

test('a compartment lifts as a unit and keeps playing across its preview button', async ({ page }) => {
  const project = cards.find(({ preview }) => preview.video);
  if (!project) return test.skip(true, 'Requires a project with a video');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const card = page.getByRole('link', { name: project.name, exact: true });
  const button = page.getByRole('button', { name: 'Preview ' + project.title, exact: true });
  const video = card.locator('video');
  await card.hover();
  await expect(video).toHaveCSS('opacity', '1');
  const position = () =>
    card.evaluate((el) => {
      const slot = el.closest('.slot')!;
      return {
        lift: slot.getBoundingClientRect().top - el.getBoundingClientRect().top,
        inset: slot.querySelector('.peek')!.getBoundingClientRect().top - el.getBoundingClientRect().top,
      };
    });
  await expect.poll(position).toEqual({ lift: 4, inset: 17 });
  const time = await video.evaluate((el: HTMLVideoElement) => el.currentTime);
  await button.hover();
  await expect(video).toHaveJSProperty('paused', false);
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(time);
  await button.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(video).toHaveJSProperty('paused', true);
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await card.hover();
  await expect.poll(position).toEqual({ lift: 0, inset: 17 });
});

test('a slow demo keeps the cover visible and falls back to the hover image on error', async ({ page }) => {
  const project = cards.find(({ preview }) => preview.video && preview.hover);
  if (!project) return test.skip(true, 'Requires a project with both a demo and a hover image');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let holdRequest!: (route: Route) => void;
  const pending = new Promise<Route>((resolve) => {
    holdRequest = resolve;
  });
  await page.route('**' + project.preview.video, holdRequest);
  await page.goto('/');
  const card = page.getByRole('link', { name: project.name, exact: true });
  await card.hover();
  const route = await pending;
  await expect(card.locator('video')).toHaveCSS('opacity', '0');
  await expect(card.locator('.interaction')).toHaveCSS('opacity', '0');
  await route.abort();
  await expect(card.locator('.interaction')).toHaveCSS('opacity', '1');
  await expect(card.locator('video')).toHaveJSProperty('paused', true);
});

test('touch screens defer hover images until keyboard focus needs one', async ({ browser }) => {
  const project = cards.find(
    ({ preview }) => preview.hover && preview.hover !== (preview.card ?? preview.image),
  );
  const hover = project?.preview.hover;
  if (!project || !hover) return test.skip(true, 'Requires a separate hover image');
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 412, height: 823 },
  });
  try {
    const requested = new Set<string>();
    page.on('request', (request) => requested.add(new URL(request.url()).pathname));
    await page.goto('/');
    const card = page.getByRole('link', { name: project.name, exact: true });
    await card
      .locator('.well img')
      .first()
      .evaluate((img: HTMLImageElement) => img.decode());
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    expect(requested.has(hover)).toBe(false);
    await page.keyboard.press('Tab');
    await card.focus();
    await expect(card.locator('.interaction')).toBeVisible();
    await expect.poll(() => requested.has(hover)).toBe(true);
    await card.locator('.interaction').evaluate((img: HTMLImageElement) => img.decode());
  } finally {
    await page.close();
  }
});

test('project cards offer stills for reduced motion and keyboard focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const { name, preview } of cards) {
    const link = page.getByRole('link', { name, exact: true });
    await expect(link.locator('.well img').first()).toHaveAttribute('src', preview.card ?? preview.image);
    if (!preview.hover) continue;
    const well = link.locator('.well');
    const image = link.locator('.interaction');
    await expect(image).toHaveAttribute('src', preview.hover);
    await expect(image).toHaveCSS('opacity', '0');
    await link.hover();
    await expect(well).toHaveCSS('filter', 'none');
    await expect(image).toHaveCSS('opacity', '1');
    await image.evaluate((img: HTMLImageElement) => img.decode());
    await page.mouse.move(0, 0);
    await expect(well).toHaveCSS('filter', 'none');
    await expect(image).toHaveCSS('opacity', '0');
    await page.keyboard.press('Tab');
    await link.focus();
    await expect(well).toHaveCSS('filter', 'none');
    await expect(image).toHaveCSS('opacity', '1');
    await page.keyboard.press('Tab');
    await expect(image).toHaveCSS('opacity', '0');
  }
});

test('project screenshots open independently and return keyboard focus', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('header a[href="/resume/"]')).toHaveCount(0);
  for (const { url, title, action } of cards) {
    const button = page.getByRole('button', { name: 'Preview ' + title, exact: true });
    await button.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link')).toHaveAttribute('href', url);
    await expect(dialog.getByRole('link')).toContainText(action === 'Try' ? 'Try demo' : action + ' app');
    await expect
      .poll(() => dialog.locator('img').evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  }
});

test('arrow keys browse previews in project order and restore the current preview key', async ({ page }) => {
  test.skip(cards.length < 2, 'Requires multiple projects');
  await page.goto('/');
  const key = (i: number) => page.getByRole('button', { name: 'Preview ' + cards[i]!.title, exact: true });
  await key(0).press('Enter');
  const dialog = page.getByRole('dialog');
  await page.keyboard.press('ArrowLeft');
  await expect(dialog).toHaveAccessibleName(cards.at(-1)!.title + ' preview');
  await page.keyboard.press('ArrowRight');
  await expect(dialog).toHaveAccessibleName(cards[0]!.title + ' preview');
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('link')).toHaveAttribute('href', cards[1]!.url);
  await page.keyboard.press('Escape');
  await expect(key(1)).toBeFocused();
});

test('touch previews play only on request and stop on navigation', async ({ browser }) => {
  const project = cards.find(({ preview }) => preview.video);
  if (!project || cards.length < 2) return test.skip(true, 'Requires a demo and another project');
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 660 },
    reducedMotion: 'reduce',
  });
  try {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    const key = page.getByRole('button', { name: 'Preview ' + project.title, exact: true });
    await key.tap();
    const dialog = page.getByRole('dialog');
    const video = page.locator('.slot').filter({ has: key }).locator('.stage video');
    await expect(video).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Play demo' }).tap();
    await expect(video).toBeVisible();
    await expect(video).toHaveJSProperty('paused', false);
    await dialog.getByRole('button', { name: 'Stop demo' }).tap();
    await expect(video).toBeHidden();
    await dialog.getByRole('button', { name: 'Play demo' }).tap();
    await expect(video).toBeVisible();
    await dialog.getByRole('button', { name: 'Next project' }).tap();
    await expect(video).toHaveJSProperty('paused', true);
    await expect(dialog).not.toHaveAccessibleName(project.title + ' preview');
    await dialog.getByRole('button', { name: 'Previous project' }).tap();
    await expect(dialog).toHaveAccessibleName(project.title + ' preview');
    await expect(video).toBeHidden();
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await dialog.getByRole('button', { name: 'Close preview' }).tap();
    await expect(dialog).toBeHidden();
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
});

test('unavailable demos leave the screenshot and app link accessible', async ({ page }) => {
  const project = cards.find(({ preview }) => preview.video);
  if (!project) return test.skip(true, 'Requires a video');
  await page.route('**' + project.preview.video, (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Preview ' + project.title, exact: true }).press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Play demo' }).press('Enter');
  await expect(dialog.getByRole('status')).toHaveText('Demo unavailable');
  await expect(dialog.getByRole('img')).toBeVisible();
  await expect(dialog.getByRole('link')).toHaveAttribute('href', project.url);
  await expect(dialog.getByRole('button', { name: 'Close preview' })).toBeFocused();
});
