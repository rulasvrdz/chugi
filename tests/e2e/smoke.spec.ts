import { expect, test } from '@playwright/test';

test('la portada carga', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Chugi');
});

for (const ruta of [
  '/tarjeta',
  '/perfil',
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

test('/login pide primero solo el correo', async ({ page }) => {
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Iniciar sesión' }),
  ).toBeVisible();
  await expect(page.getByLabel('Correo')).toBeVisible();
  await expect(page.getByLabel('Contraseña')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible();
});
