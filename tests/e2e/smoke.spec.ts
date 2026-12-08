import { expect, test } from '@playwright/test';

test('la portada carga', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Chugi');
});

test('/tarjeta sin sesión manda al registro', async ({ page }) => {
  await page.goto('/tarjeta');
  await expect(page).toHaveURL(/\/registro$/);
});

for (const ruta of [
  '/panel',
  '/panel/promociones',
  '/panel/qr-alta',
  '/caja',
]) {
  test(`${ruta} sin sesión manda a /login`, async ({ page }) => {
    await page.goto(ruta);
    await expect(page).toHaveURL(/\/login$/);
  });
}

test('/registro con ?negocio carga el formulario de correo', async ({
  page,
}) => {
  await page.goto('/registro?negocio=00000000-0000-4000-8000-000000000000');
  await expect(
    page.getByRole('heading', { name: 'Crea tu tarjeta' }),
  ).toBeVisible();
  await expect(page.getByLabel('Correo')).toBeVisible();
});
