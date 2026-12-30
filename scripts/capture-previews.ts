import { readFile } from 'node:fs/promises';
import { globSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import sharp from 'sharp';
import { parse } from 'yaml';

// Playwright installs a WebM encoder alongside Chromium. Allow a system FFmpeg too.
const cache = chromium.executablePath().split(/[\\/]chromium-\d+[\\/]/)[0]!;
const [binary] = globSync('ffmpeg-*/ffmpeg*', { cwd: cache });
const ffmpeg = process.env.FFMPEG_PATH ?? (binary ? join(cache, binary) : 'ffmpeg');
// Playwright distributes either the VP8 or VP9 encoder depending on its version.
const encoders = execFileSync(ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
const vp8 = /^\s*V\S*\s+libvpx\s/m.test(encoders);
if (!vp8 && !encoders.includes('libvpx-vp9')) throw new Error('Set FFMPEG_PATH to a build with libvpx');

async function freeze(page: Page) {
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 500));
}

// The JS clock controls timers. CSS animations run on a separate timeline.
async function advanceAnimations(page: Page, selector = 'html') {
  await page.locator(selector).evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) {
      const time = animation.playState === 'paused' ? Number(animation.currentTime) : 0;
      animation.pause();
      animation.currentTime = time + 32;
    }
  });
}

async function record(
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
  count: number,
  step?: (frame: number) => Promise<void>,
) {
  const frames: Buffer[] = [];
  for (let frame = 0; frame < count; frame++) {
    await step?.(frame);
    await page.clock.runFor(32);
    frames.push(await page.screenshot({ type: 'jpeg', quality: 94, clip }));
  }
  return frames;
}

function encode(frames: Buffer[], path: string) {
  execFileSync(
    ffmpeg,
    [
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-r',
      '30',
      '-c:v',
      'mjpeg',
      '-i',
      'pipe:0',
      '-vf',
      'scale=min(1680\\,iw):-2',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      vp8 ? 'libvpx' : 'libvpx-vp9',
      '-crf',
      vp8 ? '14' : '28',
      '-b:v',
      '1000k',
      '-cpu-used',
      '3',
      '-y',
      path,
    ],
    { input: Buffer.concat(frames) },
  );
}

async function workstation(page: Page) {
  const keyboard = page.getByRole('button', { name: 'Test keyboard' });
  await keyboard.waitFor();
  await page.getByRole('img', { name: 'Interactive workstation illustration' }).waitFor();
  const image = await page.screenshot();

  // Frame the WebGL scene without the floating navigation or test controls.
  await page.setViewportSize({ width: 2800, height: 750 });
  await page.addStyleTag({ content: '#app > :not(canvas) { opacity: 0 !important; }' });
  const clip = { x: 0, y: 0, width: 2800, height: 590 };
  await freeze(page);
  await page.clock.runFor(300);
  const card = await page.screenshot({ clip });
  await keyboard.dispatchEvent('click');
  const keys = 'QAZWSXEDCRFVTGBYHNUJMIKOLP';
  const frames = await record(page, clip, 86, async (frame) => {
    const index = (frame - 17) / 2;
    if (keys[index]) await page.keyboard.press('Key' + keys[index]);
    if (frame === 71) await page.keyboard.down('Space');
    if (frame === 79) await page.keyboard.up('Space');
  });
  await page.getByRole('region', { name: 'keyboard test' }).waitFor();
  return { image, card, hover: await page.screenshot({ clip }), frames };
}

async function raffle(page: Page) {
  await page.getByRole('button', { name: 'Load sample names' }).click();
  const draw = page.getByRole('button', { name: 'Draw a winner' });
  await draw.waitFor();
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await freeze(page);
  const image = await page.screenshot({ animations: 'disabled' });
  const stage = page.locator('.stage-scene');
  const clip = await stage.boundingBox();
  if (!clip) throw new Error('Missing raffle stage');
  const card = await page.screenshot({ clip });
  await draw.dispatchEvent('click');
  const frames = await record(page, clip, 118, () => advanceAnimations(page));
  await page.getByText('Winner announced', { exact: true }).waitFor();
  return { image, card, hover: await page.screenshot({ clip }), frames };
}

async function perable(page: Page) {
  await page.locator('.story.moving').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await freeze(page);
  await page.clock.runFor(200);
  const image = await page.screenshot();
  // Keep the phone and headline clear of the portfolio's own controls.
  await page.addStyleTag({ content: 'header { visibility:hidden } .hero .actions { display:none }' });
  await page.clock.runFor(100);
  const clip = { x: 0, y: 0, ...page.viewportSize()! };
  const card = await page.screenshot({ clip });
  const end = await page.locator('#why').evaluate((el) => el.getBoundingClientRect().bottom - innerHeight);
  const frames = await record(page, clip, 96, async (frame) => {
    const progress = (1 - Math.cos((Math.PI * frame) / 95)) / 2;
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), end * progress);
  });
  return { image, card, hover: await page.screenshot({ clip }), frames };
}

async function qrSnip(page: Page) {
  const sample = page.locator('#sample');
  const result = sample.locator('.has-result');
  await result.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await freeze(page);
  const image = await page.screenshot({ animations: 'disabled' });

  // Leave enough background above and below the result for both tall and wide cards.
  await page.setViewportSize({ width: 1280, height: 1024 });
  await page.addStyleTag({ content: '#sample { width: 704px; height: 928px; border-radius: 0; }' });
  // Make the selected code legible at thumbnail size while keeping the result beside it.
  await sample.locator('.qr-snip-app').evaluate((el) => {
    el.style.setProperty('--size', '232px');
    el.style.setProperty('--gap', '22px');
    el.style.setProperty('--result-width', '390px');
  });
  await sample.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const clip = await sample.boundingBox();
  if (!clip) throw new Error('Missing QR Snip demo');
  const replay = page.locator('#replay');
  await replay.dispatchEvent('click');
  // The cover shows the end of the drag, just before the result appears.
  await page.clock.runFor(1550);
  const card = await page.screenshot({ clip, animations: 'disabled' });
  await replay.dispatchEvent('click');
  await page.clock.runFor(300);
  const frames = await record(page, clip, 76);
  await result.waitFor();
  return { image, card, hover: await page.screenshot({ clip, animations: 'disabled' }), frames };
}

async function prayerbook(page: Page) {
  await page.locator('#top .phone .sim').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await freeze(page);
  const image = await page.screenshot({ animations: 'disabled' });
  // Keep the headline, handset and chapel inside the gallery crop.
  await page.addStyleTag({
    content: `
      #top header, .lead p, .lead .actions, .device .replay { visibility: hidden }
      #top .cover { max-width: 940px }
      #top .lead { padding-top: 158px }
      #top .device { transform-origin: top center; transform: translateY(92px) scale(.82) }
      #demo { height: 800px; display: grid; align-items: center }
    `,
  });
  const card = await page.screenshot({ animations: 'disabled' });
  const demo = page.locator('#demo');
  await demo.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await page.clock.runFor(100);
  await page.screenshot({ animations: 'disabled' });
  const clip = { x: 0, y: 0, ...page.viewportSize()! };
  // Switch languages mid-decade, then finish the same strand.
  const frames = await record(page, clip, 115, async (frame) => {
    if ([10, 22, 61, 73, 85].includes(frame)) await demo.locator('[data-go=move]').dispatchEvent('click');
    if (frame === 36) await demo.locator('[data-go=switch]').dispatchEvent('click');
    await advanceAnimations(page, '#demo');
  });
  await demo.getByText('Butil 10 sa 10', { exact: true }).waitFor();
  return { image, card, hover: await page.screenshot(), frames };
}

const captures = { io: workstation, raffler: raffle, perable, 'qr-snip': qrSnip, prayerbook };
const selected = process.argv[2];
if (selected && !Object.hasOwn(captures, selected)) throw new Error('Unknown project: ' + selected);
const browser = await chromium.launch();
try {
  for (const [id, capture] of Object.entries(captures)) {
    if (selected && id !== selected) continue;
    const { url, preview } = parse(await readFile(`src/content/projects/${id}.yml`, 'utf8'));
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'no-preference',
      colorScheme: 'light',
      ...(id === 'perable' && { locale: 'en-PH', timezoneId: 'Asia/Manila' }),
    });
    await page.clock.install();
    const response = await page.goto(url);
    if (!response?.ok()) throw new Error(`${url} returned ${response?.status()}`);
    const { frames, ...screenshots } = await capture(page);
    if (!/^\/previews\/[\w-]+\.webm$/.test(preview.video)) throw new Error(`Invalid ${id} preview.video`);
    encode(frames, 'public' + preview.video);
    console.log('Recorded ' + preview.video);
    for (const [key, png] of Object.entries(screenshots)) {
      const path = preview[key];
      if (!/^\/previews\/[\w-]+\.webp$/.test(path)) throw new Error(`Invalid ${id} preview.${key}`);
      await sharp(png)
        .webp({ quality: 90 })
        .toFile('public' + path);
      console.log('Captured ' + path);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
