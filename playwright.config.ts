/**
 * Testes de interface (Playwright): fluxos principais no navegador, contra o
 * build de produção servido pelo `vite preview` (o mesmo que vai para o Mac).
 *
 * Rodar: `npm run test:e2e` (faz o build antes). No Mac, instale os
 * navegadores uma vez com `npx playwright install chromium webkit`.
 * Chromium = motor do Chrome; WebKit = motor do Safari.
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173; // a mesma do `vite preview` (vite.config.ts)

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  // A cena 3D roda em WebGL por software no CI (sem GPU); o WebKit fica bem mais lento.
  timeout: process.env.CI ? 60_000 : 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 900 }, // tela de MacBook
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'npx vite build && npx vite preview',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
