import { expect, test } from '@playwright/test';

test.use({ isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

test('the full name fits one line on a 320px phone at default text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/', '/resume/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const name = page.locator('.site-home span');
    expect(
      await name.evaluate(
        (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
      ),
    ).toBeCloseTo(1, 1);
  }
});

test('the introduction, left-hand project titles and résumé link share a text edge', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 575, 680, 681, 826, 901, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const offsets = await page.evaluate(() => {
      const intro = document.querySelector('.introduction')!.getBoundingClientRect();
      const titles = [...document.querySelectorAll('.slot')]
        .filter((slot) => Math.abs(slot.getBoundingClientRect().left - intro.left) < 1)
        .map((slot) => slot.querySelector('h2')!);
      return [document.querySelector('h1')!, ...titles, document.querySelector('.site-bridge h2')!].map(
        (heading) => heading.getBoundingClientRect().left,
      );
    });
    expect(Math.max(...offsets) - Math.min(...offsets), String(width)).toBeLessThan(1);
  }
});

test('uneven descriptions keep paired project previews and titles aligned', async ({ page }) => {
  await page.goto('/');
  test.skip(!(await page.locator('.paired-tools').count()), 'Requires the paired project row');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, scale] of [
    [575, 100],
    [375, 112.5],
    [390, 125],
    [681, 200],
    [720, 125],
    [901, 150],
    [1440, 125],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.addStyleTag({ content: `:root { font-size: ${scale}%; }` });
    const [wide, left, right, last] = await page.locator('.slot:nth-of-type(n+2)').evaluateAll((slots) =>
      slots.map((slot) => ({
        bottom: slot.querySelector('.well')!.getBoundingClientRect().bottom,
        title: slot.querySelector('h2')!.getBoundingClientRect().top,
      })),
    );
    if (last && width > 900) expect(right, `${width}px at ${scale}%`).toEqual(last);
    else expect(left, `${width}px at ${scale}%`).toEqual(right);
    if (width > 900) expect(wide).toEqual(left);
    expect(
      await page.locator('.location').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
});

test('narrow project previews keep actions readable at double text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await page.addStyleTag({ content: ':root { font-size: 200%; }' });
  await page.evaluate(() => document.fonts.ready);
  for (const key of await page.locator('.peek').all()) {
    await key.tap();
    const preview = page.getByRole('dialog');
    await expect(preview).toBeVisible();
    const clipped = await preview.evaluate((dialog) =>
      [dialog, ...dialog.querySelectorAll('a, button')].some((el) => el.scrollWidth > el.clientWidth + 1),
    );
    expect(clipped).toBe(false);
    await preview.getByRole('button', { name: 'Close preview' }).tap();
  }
});

test('mobile contacts line up with the PDF button and stay in the same order across pages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const contacts = page.locator('footer .contact-tile');
  const order = await contacts.allTextContents();
  await page.goto('/resume/');
  await page.evaluate(() => document.fonts.ready);
  const links = page.locator('.hero .contact-tile');
  await expect(links).toHaveText(order);
  await expect(contacts).toHaveText(order);
  const button = (await page.locator('.hero-actions').boundingBox())!;
  const first = (await links.first().boundingBox())!;
  const last = (await links.last().boundingBox())!;
  expect(first.x).toBeCloseTo(button.x, 0);
  expect(last.x + last.width).toBeCloseTo(button.x + button.width, 0);
  await page.setViewportSize({ width: 826, height: 960 });
  const download = page.locator('.primary-action');
  await download.focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.formats summary')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(links.first()).toBeFocused();
  const group = (await page.locator('.hero-actions').boundingBox())!;
  expect(group.x + group.width).toBeLessThan((await links.first().boundingBox())!.x);
});
