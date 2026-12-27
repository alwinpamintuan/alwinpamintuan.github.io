import { test, expect, type Route } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { content } from '../support/content.ts';

const cards = readdirSync('src/content/projects')
  .filter((file) => file.endsWith('.yml'))
  .map((file) => ({ file, data: parse(readFileSync('src/content/projects/' + file, 'utf8')) }))
  .filter(({ data }) => data.visible !== false)
  .sort((a, b) => (a.data.order ?? 100) - (b.data.order ?? 100) || a.file.localeCompare(b.file))
  .map(({ data }) => {
    const action = data.action ?? 'Open';
    return { ...data, action, name: action + ' ' + data.title };
  });
const projectLinks = cards.map(({ name, url }) => [name, url] as const);
const contacts = content.profile.links.map((link) => [link.label, link.url] as const);
const destinations = [
  ...projectLinks,
  ['View résumé', '/resume/'] as const,
  ...contacts,
  ['Email', 'mailto:' + content.profile.email] as const,
];

test('sitemap includes visible homepage projects hosted on this site', async ({ page, request }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const urls = await page.evaluate(
    (xml) => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return Array.from(doc.querySelectorAll('url > loc'), (loc) => loc.textContent ?? '');
    },
    await sitemap.text(),
  );
  const origin = 'https://alwinpamintuan.github.io';
  expect(urls).toContain(origin + '/');
  expect(urls).toContain(origin + '/resume/');
  expect(new Set(urls).size).toBe(urls.length);
  for (const url of urls) expect(new URL(url).origin).toBe(origin);
  for (const [, href] of projectLinks) {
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
  for (const { name } of cards) {
    const card = page.getByRole('link', { name, exact: true });
    await card.getByRole('heading').click({ trial: true });
    await card.locator('.well').click({ trial: true });
    const action = card.locator('svg.open-arrow');
    await expect(action).toHaveAttribute('aria-hidden', 'true');
    await action.click({ trial: true });
  }
  for (const image of await page.getByRole('img').all()) {
    const src = await image.getAttribute('src');
    expect((await request.get(src!)).ok(), src!).toBeTruthy();
    await expect
      .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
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
    const card = cards.find((project) => project.name === name);
    if (card) {
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Preview ' + card.title })).toBeFocused();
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
  const background = () =>
    page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor);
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
    await expect
      .poll(() => page.locator('body').evaluate((element) => getComputedStyle(element).backgroundColor))
      .not.toBe(light);
  } finally {
    await context.close();
  }
});

for (const colorScheme of ['light', 'dark'] as const)
  test(`content remains accessible and reflows in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const [width, height] of [
      [375, 960],
      [768, 960],
      [1440, 960],
      [640, 450],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${width}px`,
      ).toBeTruthy();
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(audit.violations).toEqual([]);
    }
  });

test('four projects give the first two previews more space across breakpoints', async ({ page }) => {
  test.skip(cards.length !== 4, 'Requires the four-project layout');
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [375, 680, 681, 900, 901, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const [first, second, third, fourth] = await page
      .locator('.well')
      .evaluateAll((wells) => wells.map((well) => well.getBoundingClientRect().toJSON()));
    if (width <= 680) {
      expect(Math.min(first.height, second.height)).toBeGreaterThan(Math.max(third.height, fourth.height));
      expect(third.bottom).toBeLessThan(fourth.top);
      continue;
    }
    expect(third.top).toBe(fourth.top);
    expect(third.width).toBeCloseTo(fourth.width, 0);
    expect(first.bottom).toBeLessThan(second.top);
    expect(second.width).toBeGreaterThan(third.width);
    if (width > 900) {
      expect(first.width).toBeGreaterThan(second.width);
      expect(second.top).toBe(third.top);
      expect(second.bottom).toBeCloseTo(third.bottom, 0);
      expect(third.bottom).toBeCloseTo(fourth.bottom, 0);
    } else {
      expect(second.bottom).toBeLessThan(third.top);
    }
  }
});

for (const [width, height] of [
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1536, 864],
  [1920, 1080],
] as const) {
  test('desktop workbench fits at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const projects = await page
      .locator('.slot .frame')
      .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().toJSON()));
    for (const card of projects) {
      expect(card.height).toBeGreaterThanOrEqual(card.width / 2 - 0.5);
    }
    if (projects.length <= 2) {
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
      await expect(page.locator('.contact-grid')).toBeInViewport({ ratio: 1 });
    }
  });
}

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
  test.skip(!project, 'Requires a project with a video');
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
  test.skip(!project, 'Requires a project with both a demo and a hover image');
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
  test.skip(!project, 'Requires a separate hover image');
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
    expect(requested.has(project.preview.hover)).toBe(false);
    await page.keyboard.press('Tab');
    await card.focus();
    await expect(card.locator('.interaction')).toBeVisible();
    await expect.poll(() => requested.has(project.preview.hover)).toBe(true);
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
    await expect(well).toHaveCSS('filter', /grayscale\(0\.8\)/);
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

test('a narrow project card fits the title and arrow on one line', async ({ page }) => {
  test.skip(!cards.length, 'Requires a project card');
  await page.goto('/');
  const slot = page.locator('.slot').first();
  const title = slot.locator('.caption h2');
  await title.evaluate((el) => {
    el.textContent = 'Weekly Planner';
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  await page.addStyleTag({ content: '.slot:first-of-type { width:184px; }' });
  await expect(slot.locator('.open-arrow')).toBeVisible();
  expect(
    await title.evaluate(
      (el) =>
        el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)) &&
        el.scrollWidth <= el.clientWidth,
    ),
  ).toBe(true);
});

test('the introduction preserves intentional headline breaks on phones and desktops', async ({ page }) => {
  const { heading } = parse(readFileSync('src/content/home.yml', 'utf8'));
  await page.goto('/');
  const title = page.locator('.introduction h1');
  await expect(title).toHaveText(heading);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [375, 768, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 720 });
    const lines = await title.evaluate((el) =>
      Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
    );
    expect(lines, 'heading at ' + width).toBe(heading.split('\n').length);
  }
});
