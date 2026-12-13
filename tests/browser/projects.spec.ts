import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { content } from '../support/content.ts';

const cards = readdirSync('src/content/projects').filter(file => file.endsWith('.yml'))
  .map(file => ({ file, data: parse(readFileSync('src/content/projects/' + file, 'utf8')) }))
  .filter(({ data }) => data.visible !== false)
  .sort((a,b) => (a.data.order ?? 100) - (b.data.order ?? 100) || a.file.localeCompare(b.file))
  .map(({data}) => ['Open ' + data.title, data.url, data.preview] as const);
const contacts = content.profile.links.map(link => [link.label, link.url] as const);
const destinations = [...cards, ['View résumé','/resume/'] as const, ...contacts, ['Email','mailto:' + content.profile.email] as const];

test('sitemap includes visible homepage projects hosted on this site', async ({ page, request }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const urls = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    return Array.from(doc.querySelectorAll('url > loc'), loc => loc.textContent ?? '');
  }, await sitemap.text());
  const origin = 'https://alwinpamintuan.github.io';
  expect(urls).toContain(origin + '/');
  expect(urls).toContain(origin + '/resume/');
  expect(new Set(urls).size).toBe(urls.length);
  for (const url of urls) expect(new URL(url).origin).toBe(origin);
  for (const [, href] of cards) {
    const url = new URL(href);
    url.hash = '';
    if (url.origin === origin) expect(urls).toContain(url.href);
  }
});

test('project and contact links expose the intended native destinations', async ({ page, request }) => {
  await page.goto('/');
  for (const [name, href] of destinations) {
    const link = page.getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
    await link.click({ trial: true });
  }
  for (const [name] of cards) {
    const card = page.getByRole('link', { name, exact: true });
    await card.getByRole('heading').click({ trial: true });
    await card.locator('.well').click({ trial: true });
    await card.getByText('Open app').click({ trial: true });
  }
  for (const image of await page.getByRole('img').all()) {
    const src = await image.getAttribute('src');
    expect((await request.get(src!)).ok(), src!).toBeTruthy();
    await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});

test('skip link and keyboard navigation reach the page actions', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 600 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  for (const name of [...destinations.map(([label]) => label), 'Back to top']) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name, exact: true })).toBeFocused();
    if (name.startsWith('Open ')) {
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', {name: name.replace('Open ', 'Preview ')})).toBeFocused();
    }
  }
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeInViewport();
});

test('Back to top appears after scrolling and stays outside the cards', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1280, 1279, 375]) {
    await page.setViewportSize({ width, height: 400 });
    await page.goto('/');
    const backToTop = page.getByRole('link', { name: 'Back to top' });
    await expect(backToTop).toBeHidden();
    await page.keyboard.press('End');
    await expect(backToTop).toBeVisible();

    const { contacts, control } = await backToTop.evaluate((element) => ({
      contacts: element.closest('footer')!.querySelector('nav')!.getBoundingClientRect().toJSON(),
      control: element.getBoundingClientRect().toJSON(),
    }));
    expect(control.top >= contacts.bottom || control.left >= contacts.right).toBeTruthy();
    await backToTop.click();
    await expect(backToTop).toBeHidden();
    await expect(page.getByRole('main')).toBeFocused();
  }
});

test('theme follows the system until selected and persists after reload', async ({ page }) => {
  const background = () => page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const toggle = page.getByRole('switch', { name: 'Dark mode' });
  await expect(toggle).not.toBeChecked();
  const light = await background();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(toggle).toBeChecked();
  await expect.poll(background).not.toBe(light);
  await toggle.press('Space');
  await expect(toggle).not.toBeChecked();
  await expect.poll(background).toBe(light);
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await expect.poll(background).toBe(light);
});

test('legacy theme preference survives migration and another reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('project-index:theme', 'light'));
  await page.reload();
  const toggle = page.getByRole('switch', { name: 'Dark mode' });
  await expect(toggle).not.toBeChecked();
  await page.evaluate(() => localStorage.removeItem('project-index:theme'));
  await page.reload();
  await expect(toggle).not.toBeChecked();
});

test('projects and contacts remain available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: 'light' });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4322/');
    for (const [name] of destinations) {
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('switch')).toBeHidden();
    const light = await page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(light);
  } finally { await context.close(); }
});

for (const colorScheme of ['light', 'dark'] as const) test(`content remains accessible and reflows in ${colorScheme} mode`, async ({ page }) => {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
  for (const [width, height] of [[375, 960], [768, 960], [1440, 960], [640, 450]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px`).toBeTruthy();
    const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(audit.violations).toEqual([]);
  }
});

for (const [width,height] of [[1280,720],[1366,768],[1440,900],[1536,864],[1920,1080]] as const) {
  test('desktop workbench fits at ' + width, async ({page}) => {
    await page.setViewportSize({width,height});
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    if (await page.locator('.slot').count() <= 2) {
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
      await expect(page.locator('.contact-grid')).toBeInViewport({ratio:1});
    }
  });
}

test('project demos play on hover, stop on exit and respect preference changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  for (const [name, , preview] of cards) {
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

test('project cards offer stills for reduced motion and keyboard focus', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const [name, , preview] of cards) {
    const link = page.getByRole('link', { name, exact: true });
    await expect(link.locator('.well img').first()).toHaveAttribute('src', preview.card ?? preview.image);
    if (!preview.hover) continue;
    const image = link.locator('.interaction');
    await expect(image).toHaveAttribute('src', preview.hover);
    await expect(image).toHaveCSS('opacity', '0');
    await link.hover();
    await expect(image).toHaveCSS('opacity', '1');
    await image.evaluate((img: HTMLImageElement) => img.decode());
    await page.mouse.move(0, 0);
    await expect(image).toHaveCSS('opacity', '0');
    await page.keyboard.press('Tab');
    await link.focus();
    await expect(image).toHaveCSS('opacity', '1');
    await page.keyboard.press('Tab');
    await expect(image).toHaveCSS('opacity', '0');
  }
});

test('project screenshots open independently and return keyboard focus', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('header a[href="/resume/"]')).toHaveCount(0);
  for (const [name, url] of cards) {
    const button = page.getByRole('button', { name: name.replace('Open ', 'Preview '), exact:true });
    await button.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('link')).toHaveAttribute('href', url);
    await expect.poll(() => dialog.locator('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  }
});

test('the introduction preserves intentional headline breaks on phones and desktops', async ({page}) => {
  const { heading } = parse(readFileSync('src/content/home.yml', 'utf8'));
  await page.goto('/');
  const title = page.locator('.introduction h1');
  await expect(title).toHaveText(heading);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [375, 768, 1280, 1440, 1920]) {
    await page.setViewportSize({width, height:720});
    const lines = await title.evaluate(el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines, 'heading at ' + width).toBe(heading.split('\n').length);
  }
});
