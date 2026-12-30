import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

import { cards, heading } from '../support/projects.ts';
import { content } from '../support/content.ts';

const projectLinks = cards.map(({ name, url }) => [name, url] as const);
const contacts = content.profile.links.map((link) => [link.label, link.url] as const);
const destinations = [
  ...projectLinks,
  ['View résumé', '/resume/'] as const,
  ['Email', 'mailto:' + content.profile.email] as const,
  ...contacts,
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
    await page.goto('/');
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

test('the first two previews keep priority across breakpoints', async ({ page }) => {
  test.skip(![4, 5].includes(cards.length), 'Requires the paired tools layout');
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 359, 360, 375, 680, 681, 900, 901, 1200, 1280, 1440]) {
    await page.setViewportSize({ width, height: width === 1280 ? 720 : 900 });
    const [first, second, third, fourth, fifth] = await page
      .locator('.well')
      .evaluateAll((wells) => wells.map((well) => well.getBoundingClientRect().toJSON()));
    if (fifth) {
      // Wider crops cut off the handset and the adjacent QR code on short laptops.
      expect(fifth.width / fifth.height).toBeLessThanOrEqual(2.5);
      if (width <= 900) {
        expect(fifth.top).toBeGreaterThan(fourth.bottom);
        expect(fifth.width).toBeCloseTo(second.width, 0);
        expect(fifth.height).toBeLessThanOrEqual(second.height);
      }
    }
    if (width <= 680) {
      expect(Math.min(first.height, second.height)).toBeGreaterThan(Math.max(third.height, fourth.height));
      if (width < 360) {
        expect(third.bottom).toBeLessThan(fourth.top);
      } else {
        expect(third.top).toBe(fourth.top);
        expect(third.width).toBeCloseTo(fourth.width, 0);
        expect(third.right).toBeLessThan(fourth.left);
      }
      continue;
    }
    const [left, right] = fifth && width > 900 ? [fourth, fifth] : [third, fourth];
    expect(left.top).toBe(right.top);
    expect(left.width).toBeCloseTo(right.width, 0);
    expect(first.bottom).toBeLessThan(second.top);
    expect(second.width).toBeGreaterThan(third.width);
    if (width > 900) {
      expect(first.width).toBeGreaterThan(second.width);
      expect(second.top).toBe(third.top);
      expect(second.bottom).toBeCloseTo(third.bottom, 0);
      expect(left.bottom).toBeCloseTo(right.bottom, 0);
      if (fifth) {
        expect(fourth.top).toBeGreaterThan(third.bottom);
        expect(second.width).toBeGreaterThan(fifth.width);
      }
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
    if (projects.length === 4) await expect(page.locator('.bench')).toBeInViewport({ ratio: 1 });
    if (projects.length <= 2) {
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
      await expect(page.locator('.contact-grid')).toBeInViewport({ ratio: 1 });
    }
  });
}

test('preloads match the responsive images on the first two cards', async ({ page }) => {
  await page.goto('/');
  const covers = await page.locator('.well img:first-child').evaluateAll((images) =>
    images.map((image) => ({
      src: image.getAttribute('src'),
      srcset: image.getAttribute('srcset'),
      sizes: image.getAttribute('sizes'),
      priority: image.getAttribute('fetchpriority'),
    })),
  );
  const preloads = await page.locator('link[rel="preload"][as="image"]').evaluateAll((links) =>
    links.map((link) => ({
      src: link.getAttribute('href'),
      srcset: link.getAttribute('imagesrcset'),
      sizes: link.getAttribute('imagesizes'),
      priority: link.getAttribute('fetchpriority'),
    })),
  );
  expect(covers).toHaveLength(cards.length);
  expect(preloads).toEqual(covers.slice(0, 2));
  expect(covers.map(({ priority }) => priority)).toEqual(cards.map((_, i) => (i < 2 ? 'high' : 'low')));
});

test('phones preload just the Perable cover that fits their pixel density', async ({ browser }) => {
  const original = '/previews/perable-card.webp';
  const compact = '/previews/perable-compact.webp';
  test.skip(!cards.slice(0, 2).some(({ preview }) => preview.card === original), 'Requires featured Perable');
  for (const deviceScaleFactor of [2, 3]) {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor,
    });
    try {
      const requests: string[] = [];
      page.on('request', (request) => {
        const path = new URL(request.url()).pathname;
        if (path === original || path === compact) requests.push(path);
      });
      await page.goto('/');
      const cover = page.locator(`img[src="${original}"]`);
      await expect(cover).toHaveAttribute('srcset', new RegExp(compact));
      await expect(cover).toHaveAttribute('sizes', /\S/);
      await cover.evaluate((img: HTMLImageElement) => img.decode());
      expect(requests).toEqual([deviceScaleFactor === 2 ? compact : original]);
    } finally {
      await page.close();
    }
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
