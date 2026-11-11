import { expect, test, type Page } from '@playwright/test';

/**
 * App shell: sign-in routing, per-role sidebar, route guards, logout and the
 * mobile drawer. Accounts live only in the E2E server's temp DB
 * (backend/scripts/e2e_server.py).
 */
const PASSWORD = process.env.CIVICLINK_E2E_PASSWORD!;

type RoleKey = 'citizen' | 'nagarsevak' | 'officer' | 'engineer' | 'contractor' | 'admin';

/** Expected landing route and sidebar items (must match navConfig.ts). */
const ROLES: Record<RoleKey, { home: string; nav: string[] }> = {
  citizen: {
    home: '/citizen',
    nav: ['My Complaints', 'Report Issue', 'Projects', 'Development Reels', 'Announcements',
      'Cleaning Schedule', 'Directory', 'Emergency', 'My Profile'],
  },
  nagarsevak: {
    home: '/nagarsevak',
    nav: ['Overview', 'Complaints', 'Projects', 'Reels', 'Cleaning', 'Announcements', 'Feedback',
      'Analytics', 'Directory', 'Emergency', 'My Profile'],
  },
  officer: {
    home: '/officer',
    nav: ['Department Queue', 'Projects', 'Cleaning Schedule', 'Announcements', 'Directory',
      'Emergency', 'My Profile'],
  },
  engineer: {
    home: '/engineer',
    nav: ['Assigned Complaints', 'My Projects', 'Development Reels', 'Directory', 'My Profile'],
  },
  contractor: {
    home: '/contractor',
    nav: ['My Contracts', 'Development Reels', 'Directory', 'My Profile'],
  },
  admin: {
    home: '/admin',
    nav: ['Overview', 'Users', 'Roles & Permissions', 'Audit Log', 'City Map', 'Integrations',
      'Emergency Contacts', 'Projects', 'Development Reels', 'Announcements', 'My Profile'],
  },
};

async function signIn(page: Page, role: RoleKey) {
  await page.goto('/login');
  await page.getByPlaceholder('name@example.com').fill(`e2e.${role}@example.org`);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
  // Generous timeout: the first sign-in of a run hits a cold Vite dev server.
  await expect(page).toHaveURL(new RegExp(`${ROLES[role].home}$`), { timeout: 15_000 });
}

const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Main navigation' });

test('signed-out visitors are sent to /login', async ({ page }) => {
  await page.goto('/admin/users');
  await expect(page).toHaveURL(/\/login$/);
});

for (const role of Object.keys(ROLES) as RoleKey[]) {
  test(`${role}: lands on its dashboard with only its own menu`, async ({ page }) => {
    await signIn(page, role);
    const links = sidebar(page).getByRole('navigation').getByRole('link');
    await expect(links).toHaveText(ROLES[role].nav);
  });
}

test('a role cannot open another role\'s dashboard', async ({ page }) => {
  await signIn(page, 'citizen');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Not authorized' })).toBeVisible();
});

test('signed-in users visiting /login go to their dashboard', async ({ page }) => {
  await signIn(page, 'engineer');
  await page.goto('/login');
  await expect(page).toHaveURL(/\/engineer$/);
});

test('sidebar links change the URL and survive a reload', async ({ page }) => {
  await signIn(page, 'nagarsevak');
  await sidebar(page).getByRole('link', { name: 'Complaints', exact: true }).click();
  await expect(page).toHaveURL(/\/nagarsevak\/complaints$/);
  await page.reload();
  await expect(page).toHaveURL(/\/nagarsevak\/complaints$/);
  await expect(sidebar(page).getByRole('link', { name: 'Complaints', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('logout returns to the public site and protects pages again', async ({ page }) => {
  await signIn(page, 'officer');
  await page.getByRole('button', { name: /Account menu for/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await page.goto('/officer');
  await expect(page).toHaveURL(/\/login$/);
});

test('mobile: navigation opens as a drawer and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, 'citizen');
  await expect(sidebar(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
});
