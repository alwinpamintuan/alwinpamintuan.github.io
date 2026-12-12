import { defineConfig } from 'astro/config';
import { siteOrigin } from './src/lib/urls.ts';

export default defineConfig({
  site: siteOrigin,
  output: 'static',
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
