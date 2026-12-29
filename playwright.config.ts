import { defineConfig } from '@playwright/test';
import { testPort } from './scripts/server.ts';

const baseURL = `http://127.0.0.1:${testPort}`;

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node --import tsx scripts/serve.ts',
    url: `${baseURL}/resume/`,
    reuseExistingServer: false,
  },
});
