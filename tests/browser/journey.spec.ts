import { test, expect } from '@playwright/test';
import { content } from '../support/content.ts';

// Exercise the route boundary with the same browser and saved theme.
test('visitors navigate between both pages and retain their chosen theme', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await page.getByRole('link', { name: 'View résumé', exact: true }).click();
  await expect(page).toHaveURL('/resume/');
  await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
  const dark = await page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await expect
    .poll(() => page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor))
    .not.toBe(dark);
  await page.locator('.formats summary').click();
  for (const name of [/PDF/, /Word/]) {
    const href = await page.locator('.formats').getByRole('link', { name }).getAttribute('href');
    expect((await request.get(href!)).ok(), href!).toBeTruthy();
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.formats summary')).toBeFocused();
  await page.getByRole('link', { name: 'Explore projects', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  await page.goto('/404.html');
  await expect(page.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  await page.getByRole('link', { name: content.profile.name, exact: true }).click();
  await expect(page).toHaveURL('/');
  expect(errors).toEqual([]);
});

test('the brand and theme switch stay aligned across both pages', async ({ page }) => {
  const header = async (path: string, spaced = false) => {
    await page.goto(path);
    if (spaced) {
      await page.addStyleTag({
        content: `
          * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
          p { margin-bottom: 2em !important; }
        `,
      });
    }
    await page.evaluate(() => document.fonts.ready);
    return page.getByRole('banner').evaluate((el) => {
      const brand = el.querySelector('.site-home')!;
      const name = brand.querySelector('span')!;
      const label = getComputedStyle(brand);
      const mark = getComputedStyle(brand, '::before');
      const track = el.querySelector('.theme-track')!;
      return {
        left: brand.getBoundingClientRect().left,
        height: el.getBoundingClientRect().height,
        font: label.font,
        spacing: label.letterSpacing,
        logo: mark.maskImage,
        nameHeight: name.clientHeight,
        clipped: name.scrollWidth > name.clientWidth || name.scrollHeight > name.clientHeight,
        switchLeft: track.getBoundingClientRect().left,
        switchShadow: getComputedStyle(track, '::before').boxShadow,
      };
    });
  };
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [1063, 886],
    [1366, 768],
    [1440, 960],
  ] as const) {
    await page.setViewportSize({ width, height });
    const projects = await header('/');
    expect(projects.logo).toContain('favicon.svg');
    expect(projects.clipped).toBe(false);
    expect(await header('/resume/'), String(width)).toEqual(projects);
    if (width <= 390) {
      const spaced = await header('/', true);
      expect(spaced.clipped).toBe(false);
      expect(await header('/resume/', true), `increased spacing at ${width}`).toEqual(spaced);
    }
  }
});
