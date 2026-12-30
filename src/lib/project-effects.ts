import sharp from 'sharp';

// Rasterize the fixed fades once at build time. A single alpha map replaces
// several composited gradients on each cover, including on low-power GPUs.
type Opacity = (x: number, y: number) => number;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

async function gradient(width: number, height: number, opacity: Opacity, color = [0, 0, 0]) {
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      // Sample the center of each pixel in normalized cover coordinates.
      const alpha = opacity((x + 0.5) / width, (y + 0.5) / height);
      pixels.set(color, offset);
      pixels[offset + 3] = Math.round(255 * clamp(alpha));
    }
  }
  const image = await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ lossless: true })
    .toBuffer();
  return `url(data:image/webp;base64,${image.toString('base64')})`;
}

function edge(position: number, fade: number, inset = 0) {
  return clamp((Math.min(position, 1 - position) - inset) / fade);
}

export async function projectEffects(ids: string[]) {
  const effects: Record<string, string> = {};
  if (ids.includes('perable')) {
    // Fade the copy below the headline without clipping the receipt on the right.
    effects['perable-mask'] = await gradient(200, 200, (x, y) => {
      const lowerLeft = clamp((y - 0.6) / 0.03) * clamp((0.45 - x) / 0.07);
      return edge(x, 0.05) * (1 - lowerLeft);
    });
  }
  if (ids.includes('raffler')) {
    effects['raffler-mask'] = await gradient(200, 100, (x, y) => edge(x, 0.06) * edge(y, 0.05));
    effects['raffler-compact-mask'] = await gradient(200, 100, (x, y) => edge(x, 0.05, 0.22) * edge(y, 0.05));
  }
  if (ids.includes('io')) {
    const glow: Opacity = (x, y) => 1 - 2 * Math.hypot(x - 0.5, y - 0.5);
    const vignette: Opacity = (x, y) => clamp((Math.hypot((x - 0.5) / 0.66, (y - 0.5) / 1.1) - 0.1) / 0.9);
    effects['io-glow'] = await gradient(32, 32, (x, y) => glow(x, y) * 0.25, [166, 203, 255]);
    effects['io-light'] = await gradient(48, 32, (x, y) => vignette(x, y) * 0.16, [24, 24, 26]);
    effects['io-dark'] = await gradient(48, 32, (x, y) => vignette(x, y) * 0.28, [24, 24, 26]);
  }
  const variables = Object.entries(effects).map(([name, value]) => `--${name}:${value};`);
  return `.bench{${variables.join('')}}`;
}
