import { defineConfig } from 'astro/config';
import { siteOrigin } from './src/lib/urls.ts';

export default defineConfig({
  site: siteOrigin,
  output: 'static',
  build: { inlineStylesheets: 'always' },
  // Both page scripts compress to a few KB. Avoid a second request before interaction.
  vite: {
    build: {
      assetsInlineLimit: (path, content) => (path.endsWith('.js') ? content.length < 10 * 1024 : undefined),
    },
  },
  devToolbar: { enabled: false },
});
