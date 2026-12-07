import { expect, test } from '@playwright/test';

test('la portada carga', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Chugi');
});

test('/tarjeta sin sesión manda al registro', async ({ page }) => {
  await page.goto('/tarjeta');
  await expect(page).toHaveURL(/\/registro$/);
});
