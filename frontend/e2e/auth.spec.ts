import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 2: login form, registration, session handling and profile editing.
 * Runs against the E2E server's throwaway DB (backend/scripts/e2e_server.py).
 */
const PASSWORD = process.env.CIVICLINK_E2E_PASSWORD!;

type RoleKey = 'citizen' | 'nagarsevak' | 'officer' | 'engineer' | 'contractor' | 'admin';
const HOME: Record<RoleKey, string> = {
  citizen: '/citizen', nagarsevak: '/nagarsevak', officer: '/officer',
  engineer: '/engineer', contractor: '/contractor', admin: '/admin',
};
const ROLE_LABEL: Record<RoleKey, string> = {
  citizen: 'Citizen', nagarsevak: 'Nagar Sevak', officer: 'Officer',
  engineer: 'Engineer', contractor: 'Contractor', admin: 'Administrator',
};

async function fillLogin(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function signIn(page: Page, role: RoleKey) {
  await fillLogin(page, `e2e.${role}@example.org`, PASSWORD);
  await expect(page).toHaveURL(new RegExp(`${HOME[role]}$`), { timeout: 15_000 });
}

test.describe('login form', () => {
  test('validates before sending', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Enter your email address.')).toBeVisible();
    await expect(page.getByText('Enter your password.')).toBeVisible();
    await page.getByLabel('Email address').fill('not-an-email');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText(/Enter a valid email address/)).toBeVisible();
  });

  test('show/hide password toggles the field type', async ({ page }) => {
    await page.goto('/login');
    const field = page.getByLabel('Password', { exact: true });
    await field.fill('secret-value');
    await expect(field).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(field).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(field).toHaveAttribute('type', 'password');
  });

  test('wrong credentials show a credentials error', async ({ page }) => {
    await fillLogin(page, 'e2e.citizen@example.org', 'wrong-password');
    await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('server errors are distinguished from wrong credentials', async ({ page }) => {
    await page.route('**/api/v1/auth/login', (r) => r.fulfill({ status: 500, body: 'boom' }));
    await fillLogin(page, 'e2e.citizen@example.org', PASSWORD);
    await expect(page.getByRole('alert')).toContainText('The server had a problem (error 500)');

    await page.unroute('**/api/v1/auth/login');
    await page.route('**/api/v1/auth/login', (r) => r.abort('connectionrefused'));
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Cannot reach the server');
  });
});

test.describe('registration', () => {
  test('duplicate email shows a clear message', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Full name').fill('Someone Else');
    await page.getByLabel('Email address').fill('e2e.citizen@example.org');
    await page.getByLabel('Password', { exact: true }).fill('another-pass');
    await page.getByLabel('Confirm password').fill('another-pass');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('An account with this email already exists.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in instead' })).toBeVisible();
  });

  test('new accounts are always citizens and there is no role choice', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByLabel(/role/i)).toHaveCount(0);
    await page.getByLabel('Full name').fill('New Citizen');
    await page.getByLabel('Email address').fill(`e2e.new.${Date.now()}@example.org`);
    await page.getByLabel('Password', { exact: true }).fill('new-pass-123');
    await page.getByLabel('Confirm password').fill('new-pass-123');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/citizen$/, { timeout: 15_000 });
    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'New Citizen' })).toBeVisible();
    await expect(page.locator('dd').filter({ hasText: /^Citizen$/ })).toBeVisible();
  });

  test('mismatched passwords are caught before sending', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Password', { exact: true }).fill('abcdef');
    await page.getByLabel('Confirm password').fill('abcdeg');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('The passwords do not match.')).toBeVisible();
    await expect(page.getByText('Enter your full name.')).toBeVisible();
  });
});

test.describe('session', () => {
  test('reload keeps a valid session', async ({ page }) => {
    await signIn(page, 'engineer');
    await page.reload();
    await expect(page).toHaveURL(/\/engineer$/);
    await expect(page.getByRole('button', { name: /Account menu for/ })).toBeVisible();
  });

  test('an expired session shows "Session expired" and goes to login', async ({ page }) => {
    await signIn(page, 'citizen');
    await page.evaluate(() => {
      localStorage.setItem('civiclink_access_token', 'expired-token');
      localStorage.setItem('civiclink_refresh_token', 'expired-refresh');
    });
    await page.goto('/citizen/report');
    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
    await expect(page.getByText('Session expired. Please sign in again.')).toBeVisible();
    // Signing in again returns to the page that was requested.
    await page.getByLabel('Email address').fill('e2e.citizen@example.org');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/citizen\/report$/, { timeout: 15_000 });
  });

  test('after logout the back button cannot reopen protected pages', async ({ page }) => {
    await signIn(page, 'admin');
    await page.goto('/admin/users');
    await page.getByRole('button', { name: /Account menu for/ }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: /Account menu for/ })).toHaveCount(0);
  });
});

test.describe('profile', () => {
  for (const role of Object.keys(HOME) as RoleKey[]) {
    test(`${role}: avatar menu opens My Profile with real details`, async ({ page }) => {
      await signIn(page, role);
      await page.getByRole('button', { name: /Account menu for/ }).click();
      await page.getByRole('menuitem', { name: 'My Profile' }).click();
      await expect(page).toHaveURL(/\/profile$/);
      const details = page.locator('dl');
      await expect(details).toContainText(`e2e.${role}@example.org`);
      await expect(details).toContainText(ROLE_LABEL[role]);
      // e2e_server assigns a ward to citizen/Nagar Sevak/contractor and a department to officer/engineer.
      if (['citizen', 'nagarsevak', 'contractor'].includes(role)) await expect(details).toContainText('Ward #9901: E2E Ward');
      if (['officer', 'engineer'].includes(role)) await expect(details).toContainText('E2E Department');
    });
  }

  test('edit name and phone; values change only after a successful save', async ({ page }) => {
    await signIn(page, 'contractor');
    await page.goto('/profile');
    const heading = page.getByRole('heading', { level: 1 });
    const before = (await heading.textContent())!;

    // Failed save: nothing changes on screen.
    await page.route('**/api/v1/users/*', (r) =>
      r.request().method() === 'PATCH' ? r.fulfill({ status: 500, body: '' }) : r.continue());
    await page.getByRole('button', { name: 'Edit details' }).click();
    await page.getByLabel('Full name').fill('Should Not Appear');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alert')).toContainText('Your changes were not saved');
    await expect(heading).toHaveText(before);
    await page.unroute('**/api/v1/users/*');

    // Client validation.
    await page.getByLabel('Full name').fill(' ');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(/Enter your full name/)).toBeVisible();

    // Successful save, persisted across reload.
    await page.getByLabel('Full name').fill('E2E Contractor Renamed');
    await page.getByLabel(/^Phone/).fill('+91 98200 12345');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Your details were saved.' })).toBeVisible();
    await expect(heading).toHaveText('E2E Contractor Renamed');
    await page.reload();
    await expect(heading).toHaveText('E2E Contractor Renamed');
    await expect(page.locator('dl')).toContainText('+91 98200 12345');
  });
});
