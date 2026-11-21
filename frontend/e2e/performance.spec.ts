import { expect, test } from '@playwright/test';

/**
 * Phase 4: lazy loading, pagination UI, debounced search, request abort.
 * Pagination is exercised with intercepted API responses (test-only, nothing
 * is stored), because the E2E database has no directory entries.
 */

test('Leaflet and Three.js are not downloaded on pages that do not use them', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(r.url()); });
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.goto('/announcements');
  await expect(page.getByRole('heading', { name: 'Civic Announcements' })).toBeVisible();
  expect(scripts.some((u) => /LiveCivicMap|leaflet/i.test(u))).toBe(false);
  expect(scripts.some((u) => /AntigravityBackground|three/i.test(u))).toBe(false);
});

test('directory: pages through results and debounces the search', async ({ page }) => {
  const calls: URL[] = [];
  await page.route('**/api/v1/municipal-officials?*', async (route) => {
    const url = new URL(route.request().url());
    calls.push(url);
    const limit = Number(url.searchParams.get('limit'));
    const offset = Number(url.searchParams.get('offset'));
    const total = 30;
    const items = Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, i) => ({
      id: `o${offset + i}`, name: `Official ${offset + i + 1}`, designation: 'Clerk', is_elected: false,
      office_hours: null, created_at: '2026-01-01T00:00:00Z',
    }));
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'X-Total-Count': String(total) }, body: JSON.stringify(items) });
  });

  await page.goto('/directory');
  await expect(page.getByText('Showing 1–12 of 30 officials')).toBeVisible();
  await expect(page.getByText('Official 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Showing 13–24 of 30 officials')).toBeVisible();
  await expect(page.getByText('Official 13', { exact: true })).toBeVisible();
  expect(calls.at(-1)!.searchParams.get('offset')).toBe('12');

  // Typing quickly sends one request for the final value, not one per key.
  const before = calls.length;
  await page.getByLabel('Search by designation').pressSequentially('Engineer', { delay: 30 });
  await expect.poll(() => calls.filter((u) => u.searchParams.get('designation') === 'Engineer').length).toBe(1);
  const searchCalls = calls.slice(before).filter((u) => u.searchParams.has('designation'));
  expect(searchCalls.map((u) => u.searchParams.get('designation'))).toEqual(['Engineer']);
  // A new filter returns to page 1.
  expect(calls.at(-1)!.searchParams.get('offset')).toBe('0');
});

test('a failed page load shows an error with retry, not an empty list', async ({ page }) => {
  let fail = true;
  await page.route('**/api/v1/announcements?*', (route) =>
    fail
      ? route.fulfill({ status: 503, body: '' })
      : route.fulfill({ status: 200, contentType: 'application/json', headers: { 'X-Total-Count': '0' }, body: '[]' }));
  await page.goto('/announcements');
  await expect(page.getByText(/Data could not be loaded/)).toBeVisible();
  await expect(page.getByText('No announcements have been published yet.')).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('No announcements have been published yet.')).toBeVisible();
});
