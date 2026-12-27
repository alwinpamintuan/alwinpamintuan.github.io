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
  await expect(page).toHaveURL('http://127.0.0.1:4322/resume/');
  await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
  const dark = await page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await expect
    .poll(() => page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor))
    .not.toBe(dark);
  await page.locator('.formats summary').click();
  for (const name of [/PDF/, /Word/]) {
    const href = await page.getByRole('link', { name }).getAttribute('href');
    expect((await request.get(href!)).ok(), href!).toBeTruthy();
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.formats summary')).toBeFocused();
  await page.getByRole('link', { name: 'Explore projects', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:4322/');
  await expect(page.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  await page.goto('/404.html');
  await expect(page.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  await page.getByRole('link', { name: content.profile.name, exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:4322/');
  expect(errors).toEqual([]);
});
