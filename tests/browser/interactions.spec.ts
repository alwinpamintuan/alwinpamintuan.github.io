import { expect, test } from '@playwright/test';

test.describe('phone interactions', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'no-preference',
  });

  test('theme text and paper switch together on the first frame', async ({ page }) => {
    for (const path of ['/', '/resume/']) {
      await page.goto(path);
      await page.evaluate(() => {
        document.addEventListener(
          'click',
          () => {
            const home = document.querySelector<HTMLElement>('.site-home')!;
            document.body.dataset.readable = String(
              getComputedStyle(home).color === getComputedStyle(document.body).color,
            );
          },
          { once: true },
        );
      });
      await page.getByRole('switch').tap();
      await expect(page.locator('body')).toHaveAttribute('data-readable', 'true');
    }
  });

  test('production menu and skill durations survive CSS minification', async ({ page }) => {
    await page.goto('/resume/');
    // Read timings in the click's own task, before a broken sub-millisecond animation finishes.
    await page.evaluate(() => {
      document.addEventListener('click', () => {
        for (const element of document.querySelectorAll<HTMLElement>(
          '.header-nav,.formats div,.evidence-panels',
        )) {
          const animation = element.getAnimations()[0];
          if (!animation) continue;
          element.dataset.duration = String(animation.effect!.getTiming().duration);
          if (element.querySelector('details[open][inert]')) element.dataset.retained = 'true';
        }
      });
    });
    const section = page.locator('.page-menu summary');
    await section.tap();
    await expect(page.locator('.header-nav')).toHaveAttribute('data-duration', '180');
    await section.tap();
    await expect(page.locator('.header-nav')).toBeHidden();
    const formats = page.locator('.formats summary');
    const panel = page.locator('.formats div');
    await formats.tap();
    await expect(panel).toHaveAttribute('data-duration', '180');
    await formats.tap();
    await expect(panel).toHaveAttribute('data-duration', '160');
    await expect(panel).toBeHidden();
    const skill = page.locator('.skill-trigger').first();
    if (!(await skill.count())) return;
    await skill.tap();
    const evidence = page.locator('.evidence-panels');
    await expect(evidence).toHaveAttribute('data-duration', '200');
    await expect(page.locator('.skill-evidence[open] a').first()).toBeInViewport();
    await page.locator('.evidence-close:visible').tap();
    await expect(evidence).toHaveAttribute('data-retained', 'true');
    await expect(evidence.locator('[open]')).toHaveCount(0);
    await expect(skill).toBeFocused();
  });

  test('a horizontal swipe pages only the artwork and returns to a visible preview key', async ({ page }) => {
    await page.goto('/');
    const keys = page.locator('.peek');
    test.skip((await keys.count()) < 2, 'Requires two projects');
    await keys.first().tap();
    const panel = page.locator('.snapshot:popover-open');
    const stage = panel.locator('.stage');
    const pager = panel.locator('[data-step="1"]');
    await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0);
    const original = await panel.getAttribute('id');
    const position = await pager.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (dx: number, dy = 0, cancel = false) => {
      const box = (await stage.boundingBox())!;
      const move = (type: 'touchStart' | 'touchMove', progress: number) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: [
            { x: box.x + box.width / 2 + dx * progress, y: box.y + box.height / 2 + dy * progress },
          ],
        });
      await move('touchStart', 0);
      for (let i = 1; i <= 5; i++) await move('touchMove', i / 5);
      const transform = await stage.locator('.media').evaluate((el) => getComputedStyle(el).transform);
      await cdp.send('Input.dispatchTouchEvent', {
        type: cancel ? 'touchCancel' : 'touchEnd',
        touchPoints: [],
      });
      return transform;
    };
    await swipe(4, 75);
    await swipe(12);
    await swipe(-105, 0, true);
    await expect(panel).toHaveAttribute('id', original!);
    await expect(stage.locator('.media')).toHaveCSS('transform', 'none');
    expect(await swipe(-135)).not.toBe('none');
    await expect(panel).toHaveAttribute('id', (await keys.nth(1).getAttribute('popovertarget'))!);
    expect(await pager.boundingBox()).toEqual(position);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await swipe(135)).toBe('none');
    await expect(panel).toHaveAttribute('id', original!);
    await swipe(125);
    await expect(panel).toHaveAttribute('id', (await keys.last().getAttribute('popovertarget'))!);
    expect(await stage.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    await panel.locator('[popovertargetaction="hide"]').tap();
    await expect(keys.last()).toBeFocused();
    await expect(keys.last()).toBeInViewport({ ratio: 1 });
  });

  test('a delayed screenshot retains the cover and a pending demo can be cancelled', async ({ page }) => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.goto('/');
    const card = page.locator('.slot:has(video)').first();
    test.skip(!(await card.count()), 'Requires a video');
    const image = card.locator('.stage img');
    const video = card.locator('.well video');
    for (const asset of [image, video]) {
      await page.route('**' + (await asset.getAttribute('src')), async (route) => {
        await hold;
        await route.continue();
      });
    }
    try {
      await card.locator('.peek').tap();
      const media = card.locator('.media');
      await expect(media).not.toHaveCSS('background-image', 'none');
      await expect(image).toHaveCSS('opacity', '0');
      await card.getByRole('button', { name: 'Play demo' }).tap();
      await card.getByRole('button', { name: 'Cancel loading demo' }).tap();
      await expect(media.locator('video')).toHaveCount(0);
      await expect(card.getByRole('button', { name: 'Play demo' })).toBeVisible();
    } finally {
      release();
    }
    await expect(image).toHaveCSS('opacity', '1');
    await expect(card.locator('.demo-error')).toBeHidden();
  });
});

test('keyboard focus changes the project still immediately', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const frame = page.locator('.frame:focus-visible');
  await expect(frame).toHaveCount(1);
  const still = frame.locator('.interaction');
  if (await still.count()) await expect(still).toHaveCSS('transition-duration', '0s');
});
