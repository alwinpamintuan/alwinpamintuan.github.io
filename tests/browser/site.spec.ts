import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { content, routes } from '../support/content.ts';
import { siteOrigin } from '../../src/lib/urls.ts';

// Prevent broken deployed routes, assets, anchors, and local downloads.
test('published pages and their local destinations resolve without script errors', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const route of ['/', ...routes]) {
    expect((await page.goto(route))?.ok(), route).toBeTruthy();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', siteOrigin + route);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', siteOrigin + route);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    const destinations = await page
      .locator('a[href],img[src],link[rel="stylesheet"],script[src]')
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('src') ?? element.getAttribute('href')!),
      );
    for (const destination of new Set(destinations)) {
      const url = new URL(destination, page.url());
      if (url.origin !== new URL(page.url()).origin) continue;
      if (url.pathname !== route || !url.hash)
        expect((await request.get(url.pathname)).ok(), destination).toBeTruthy();
      if (url.hash) {
        await page.goto(url.pathname + url.hash);
        await expect(
          page.locator(`[id="${decodeURIComponent(url.hash.slice(1))}"]`),
          destination,
        ).toHaveCount(1);
        await page.goto(route);
      }
    }
  }
  await page.goto('/resume/');
  await expect(page.getByRole('link', { name: 'Explore projects', exact: true })).toHaveAttribute(
    'href',
    '/',
  );
  await expect(page.getByRole('link', { name: content.profile.name, exact: true })).toHaveAttribute(
    'href',
    '/',
  );
  for (const name of ['Get in touch', 'Contact and profiles']) {
    const contacts = page.getByRole('navigation', { name });
    for (const link of content.profile.links)
      await expect(contacts.getByRole('link', { name: link.label, exact: true })).toHaveAttribute(
        'href',
        link.url,
      );
    await expect(contacts.getByRole('link', { name: 'Email' })).toHaveAttribute(
      'href',
      'mailto:' + content.profile.email,
    );
  }
  for (const credential of content.certifications)
    if (credential.credentialUrl) {
      await expect(
        page.getByRole('link', { name: `View credential for ${credential.name}` }),
      ).toHaveAttribute('href', credential.credentialUrl);
    }
  expect(errors).toEqual([]);
});

// Prevent inaccessible or horizontally clipped real content on supported pages.
for (const colorScheme of ['light', 'dark'] as const)
  test(`published pages remain accessible and reflow in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const route of routes) {
      for (const [width, height] of [
        [375, 960],
        [768, 960],
        [1440, 960],
        [640, 450],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.goto(route);
        await page.evaluate(() => document.fonts.ready);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${route} at ${width}px`,
        ).toBeTruthy();
        // Audit both mobile and desktop markup; intermediate widths still check reflow.
        if (width === 375 || width === 1440) {
          const audit = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze();
          expect(audit.violations, route).toEqual([]);
        }
      }
    }
  });

// Prevent résumé content/downloads disappearing when JavaScript cannot run.
test('career details and downloads remain available without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/resume/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(content.profile.summary);
    await expect(page.locator('.profile-line')).toContainText(content.profile.title);
    if (content.profile.introLocation)
      await expect(page.locator('.profile-line')).toContainText(content.profile.introLocation);
    for (const job of content.experience) await expect(page.getByRole('main')).toContainText(job.company);
    const primary = page.getByRole('link', { name: 'Download PDF' });
    await expect(primary).toBeVisible();
    await expect(primary).toHaveAttribute('href', /\.pdf$/);
    await page.locator('.formats summary').click();
    await expect(page.getByRole('link', { name: /Word/ })).toHaveAttribute('href', /\.docx$/);
  } finally {
    await context.close();
  }
});

// Prevent keyboard visitors being trapped in the header and printouts losing career content.
test('skip link enters the content and printing exposes a conventional résumé', async ({ page }) => {
  await page.goto('/resume/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Download PDF' })).toBeFocused();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.hero')).toBeHidden();
  await expect(page.getByRole('contentinfo')).toBeHidden();
  const document = page.getByRole('article');
  await expect(document).toBeVisible();
  await expect(document).toContainText(content.profile.name);
  for (const job of content.experience) await expect(document).toContainText(job.company);
});

test('linked skills reveal the matching credentials', async ({ page }) => {
  await page.goto('/resume/');
  for (const group of content.expertise)
    for (const skill of group.tools) {
      const credentials = content.certifications.filter((c) => c.credentialUrl && c.skills?.includes(skill));
      if (!credentials.length) continue;
      const trigger = page.getByRole('button', { name: skill, exact: true });
      await trigger.click();
      const panel = page.getByLabel('Evidence for ' + skill, { exact: true });
      for (const item of credentials) {
        await expect(panel.getByRole('link', { name: item.name })).toHaveAttribute(
          'href',
          item.credentialUrl!,
        );
      }
      await panel.getByRole('button', { name: 'Close' }).click();
      await expect(trigger).toBeFocused();
    }
});
