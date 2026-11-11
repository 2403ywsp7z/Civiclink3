import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

/**
 * Screenshot walkthrough: every page per role, in dark and light themes, at
 * the widths in CIVICLINK_WIDTHS (default 1366). Runs only when
 * CIVICLINK_SCREENSHOT_DIR is set; screenshots go there (keep it outside the
 * repo). Fails on any console error.
 */
const OUT = process.env.CIVICLINK_SCREENSHOT_DIR;
const WIDTHS = (process.env.CIVICLINK_WIDTHS ?? '1366').split(',').map(Number);
const THEMES = ['dark', 'light'] as const;
const PASSWORD = process.env.CIVICLINK_E2E_PASSWORD!;

test.skip(!OUT, 'Set CIVICLINK_SCREENSHOT_DIR to run the screenshot walkthrough.');

const PUBLIC_PAGES = ['/', '/login', '/register', '/projects', '/reels', '/announcements', '/emergency', '/directory', '/cleaning'];
const ROLE_PAGES: Record<string, string[]> = {
  citizen: ['/citizen', '/citizen/report', '/profile'],
  nagarsevak: ['/nagarsevak', '/nagarsevak/complaints', '/nagarsevak/projects', '/nagarsevak/reels',
    '/nagarsevak/cleaning', '/nagarsevak/announcements', '/nagarsevak/feedback', '/nagarsevak/analytics'],
  officer: ['/officer'],
  engineer: ['/engineer', '/engineer/projects'],
  contractor: ['/contractor'],
  admin: ['/admin', '/admin/users', '/admin/roles', '/admin/audit', '/admin/map', '/admin/integrations'],
};

function watchConsole(page: Page, errors: string[]) {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${page.url()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
}

async function setTheme(page: Page, theme: string) {
  await page.addInitScript((t) => localStorage.setItem('civiclink_theme', t), theme);
}

async function shoot(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: path.join(OUT!, `${name}.png`), fullPage: true });
}

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test(`public pages, ${theme}, ${width}px`, async ({ page }) => {
      const errors: string[] = [];
      watchConsole(page, errors);
      await setTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      for (const p of PUBLIC_PAGES) {
        await page.goto(p);
        await shoot(page, `public${p.replace(/\//g, '_') || '_home'}-${theme}-${width}`);
      }
      expect(errors).toEqual([]);
    });

    for (const [role, pages] of Object.entries(ROLE_PAGES)) {
      test(`${role} pages, ${theme}, ${width}px`, async ({ page }) => {
        test.setTimeout(120_000);
        const errors: string[] = [];
        watchConsole(page, errors);
        await setTheme(page, theme);
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/login');
        await page.getByLabel('Email address').fill(`e2e.${role}@example.org`);
        await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        await page.getByRole('button', { name: 'Sign in' }).click();
        await expect(page).toHaveURL(/\/(citizen|nagarsevak|officer|engineer|contractor|admin)$/, { timeout: 15_000 });
        for (const p of pages) {
          await page.goto(p);
          await shoot(page, `${role}${p.replace(/\//g, '_')}-${theme}-${width}`);
        }
        expect(errors).toEqual([]);
      });
    }
  }
}
