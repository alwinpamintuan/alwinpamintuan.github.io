import type { APIRoute } from 'astro';
import { projects } from '../data/projects';
import { siteOrigin, sitePath } from '../lib/urls';
import { loadContent } from '../lib/content';
export const GET: APIRoute = () => {
  const content = loadContent();
  const locations = new Set<string>();
  if (!content.sample) {
    const paths = [
      '/',
      sitePath(),
      ...content.work.filter((work) => work.visible && work.slug).map((work) => sitePath(work.slug + '/')),
      ...projects.map((project) => project.url),
    ];
    for (const path of paths) {
      const url = new URL(path, siteOrigin);
      if (url.origin !== siteOrigin) continue;
      url.hash = '';
      locations.add(url.href);
    }
  }
  const entries = [...locations]
    .map((url) => `<url><loc>${url.replaceAll('&', '&amp;')}</loc></url>`)
    .join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`,
    {
      headers: { 'Content-Type': 'application/xml' },
    },
  );
};
