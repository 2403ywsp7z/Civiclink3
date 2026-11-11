import { defineConfig } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * E2E suite. Starts its own backend on a throwaway SQLite DB
 * (backend/scripts/e2e_server.py) and a Vite dev server proxied to it, on
 * ports that differ from the normal dev setup. Uses the installed Microsoft
 * Edge, so no Playwright browser download is needed.
 */
const BACKEND_PORT = 8100;
const FRONTEND_PORT = 5174;

// One random password per run, shared with the specs through the environment.
process.env.CIVICLINK_E2E_PASSWORD ??= `E2e-${randomBytes(12).toString('hex')}`;

const backendDir = fileURLToPath(new URL('../backend', import.meta.url));
const python = path.join(backendDir, 'venv', 'Scripts', 'python.exe');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 30_000,
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    channel: 'msedge',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: `"${python}" -m scripts.e2e_server --port ${BACKEND_PORT}`,
      cwd: backendDir,
      url: `http://127.0.0.1:${BACKEND_PORT}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { CIVICLINK_E2E_PASSWORD: process.env.CIVICLINK_E2E_PASSWORD },
    },
    {
      command: `npx vite --port ${FRONTEND_PORT} --strictPort --host 127.0.0.1`,
      url: `http://127.0.0.1:${FRONTEND_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { CIVICLINK_API_TARGET: `http://127.0.0.1:${BACKEND_PORT}` },
    },
  ],
});
