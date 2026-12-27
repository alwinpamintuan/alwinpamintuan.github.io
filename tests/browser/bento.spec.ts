import { expect, test } from '@playwright/test';
import { packBento } from '../../src/data/bento.ts';
import { serveDist } from '../../scripts/server.ts';
import { projects } from '../fixtures/projects.ts';

test('bento spans fill complete rows for zero to 100 projects', () => {
  for (let count = 0; count <= 100; count++) {
    const spans = packBento(count);
    expect(spans, 'projects: ' + count).toHaveLength(count + 1);
    let columns = 0;
    for (const span of spans) {
      expect(Number.isInteger(span) && span > 0).toBe(true);
      columns += span;
      expect(columns, 'projects: ' + count).toBeLessThanOrEqual(12);
      if (columns === 12) columns = 0;
    }
    expect(columns, 'projects: ' + count).toBe(0);
  }
});

test('multi-row project titles fit on both sides of each breakpoint', async ({ page }) => {
  const server = await serveDist(0, 'work/fixture-site');
  try {
    await page.goto(new URL('/', server.url).href);
    const titles = page.locator('.caption h2');
    await expect(titles).toHaveText(projects.map((project) => project.title));
    for (const [width, columns] of [
      [680, 1],
      [681, 2],
      [900, 2],
      [901, 12],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      const grid = await page
        .locator('.bench')
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
      expect(grid, 'width: ' + width).toBe(columns);
      const overflow = await titles.evaluateAll((elements) =>
        elements
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return (
              rect.height > parseFloat(getComputedStyle(element).lineHeight) + 1 ||
              element.scrollWidth > element.clientWidth + 1 ||
              rect.left < 0 ||
              rect.right > innerWidth
            );
          })
          .map((element) => element.textContent),
      );
      expect(overflow, 'wrapped or clipped titles at ' + width + 'px').toEqual([]);
    }
  } finally {
    await server.close();
  }
});
