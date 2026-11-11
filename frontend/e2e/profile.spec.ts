import { expect, test, type Page } from '@playwright/test';

/**
 * Profile password change against the real /auth/change-password endpoint.
 * Uses the dedicated e2e.profile account (backend/scripts/e2e_server.py) so
 * the other E2E accounts keep their password.
 */
const EMAIL = 'e2e.profile@example.org';
const ORIGINAL = process.env.CIVICLINK_E2E_PASSWORD!;
const NEW_PASSWORD = `${ORIGINAL}-new`;

async function signIn(page: Page, password: string) {
  await page.goto('/login');
  await page.getByPlaceholder('name@example.com').fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(password);
  await page.locator('button[type="submit"]').click();
}

test('profile: change password with validation and server errors', async ({ page }) => {
  test.setTimeout(60_000); // three sign-ins plus a password change
  await signIn(page, ORIGINAL);
  await expect(page).toHaveURL(/\/citizen$/, { timeout: 15_000 });
  await page.goto('/profile');

  const current = page.getByLabel('Current password');
  const next = page.getByLabel('New password', { exact: true });
  const confirm = page.getByLabel('Confirm new password');
  const submit = page.getByRole('button', { name: 'Change password' });

  // Client-side checks: nothing is sent.
  await next.fill('abc');
  await confirm.fill('abd');
  await submit.click();
  await expect(page.getByText('Enter your current password.')).toBeVisible();
  await expect(page.getByText('Use at least 6 characters.')).toBeVisible();
  await expect(page.getByText('The passwords do not match.')).toBeVisible();
  await expect(current).toHaveAttribute('aria-invalid', 'true');

  // Wrong current password: rejected by the backend.
  await current.fill('definitely-wrong');
  await next.fill(NEW_PASSWORD);
  await confirm.fill(NEW_PASSWORD);
  await submit.click();
  await expect(page.getByText('The current password is incorrect.')).toBeVisible();

  // Correct current password.
  await current.fill(ORIGINAL);
  await submit.click();
  await expect(page.getByRole('status').filter({ hasText: 'Password changed' })).toBeVisible();
  await expect(current).toHaveValue('');

  // The old password no longer works; the new one does.
  await page.getByRole('button', { name: /Account menu for/ }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, ORIGINAL);
  await expect(page.getByText('Incorrect email or password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/citizen$/, { timeout: 15_000 });
});
