import { fileURLToPath } from 'node:url';
import config from '../../astro.config.mjs';

// Exercise the real homepage with a larger collection only in isolated test builds.
export default {
  ...config,
  vite: {
    ...config.vite,
    resolve: {
      alias: { '../data/projects': fileURLToPath(new URL('./projects.ts', import.meta.url)) },
    },
  },
};
