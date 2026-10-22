import { test, expect } from '@playwright/test';

async function signInResident(page, { verified = false } = {}) {
  await page.route('**/auth/login', (route) => route.fulfill({ json: { data: { accessToken: 'e2e-token', user: { _id: 'resident-1', role: 'citizen', isResidencyVerified: verified } } } }));
  await page.route('**/eligibility/me', (route) => route.fulfill({ json: { data: { isResidencyVerified: verified, latestVerification: null } } }));
  await page.goto('/login');
  await page.getByLabel(/email address/i).fill('resident@example.org');
  await page.getByLabel('Password').fill('StrongPass1!');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/citizen\/dashboard/);
}

test('resident can register and reach the citizen dashboard', async ({ page }) => {
  await page.route('**/auth/register', (route) => route.fulfill({ json: { data: { accessToken: 'e2e-token', user: { _id: 'resident-1', name: 'Test Resident', role: 'citizen' } } } }));
  await page.goto('/register');
  await page.getByLabel(/full name/i).fill('Test Resident');
  await page.getByLabel(/email address/i).fill('resident@example.org');
  await page.getByLabel(/area or neighborhood/i).fill('Central');
  await page.getByLabel(/ward/i).selectOption({ label: 'Central Ward' });
  await page.getByLabel(/create password/i).fill('StrongPass1!');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /create account/i }).click();
  await expect(page).toHaveURL(/citizen\/dashboard/);
});

test('resident can open residency verification and review document requirements', async ({ page }) => {
  await signInResident(page);
  await page.goto('/citizen/verification');
  await page.getByRole('button', { name: /start verification/i }).click();
  await expect(page.getByText('Document type')).toBeVisible();
});

test('proposal creation opens the validated multi-step editor', async ({ page }) => {
  await signInResident(page, { verified: true });
  await page.route('**/categories*', (route) => route.fulfill({ json: { data: [] } }));
  await page.route('**/budget-cycles**', (route) => route.fulfill({ json: { data: [] } }));
  await page.goto('/citizen/proposals/new');
  await expect(page.getByRole('heading', { name: /share an idea for your community/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /continue/i })).toBeDisabled();
});

test('voting page explains residency and cycle requirements', async ({ page }) => {
  await signInResident(page);
  await page.route('**/budget-cycles**', (route) => route.fulfill({ json: { data: [] } }));
  await page.goto('/citizen/vote');
  await expect(page.getByRole('heading', { name: /vote on community ideas/i })).toBeVisible();
});
