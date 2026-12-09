import { randomBytes } from 'node:crypto';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { expect, test, type Page } from '@playwright/test';
import type { Database } from '../../src/lib/supabase/database.types';

// Humo de CHUG-51: login de dueño y de caja, y carga de /tarjeta. Corre contra un proyecto
// real de Supabase (sellos-app). Las cuentas de dueño y caja ya existen y sus credenciales
// vienen SOLO de variables de entorno; el cliente de /tarjeta es sintético y se borra al final.
const url = process.env.E2E_SUPABASE_URL;
const secretKey = process.env.E2E_SUPABASE_SECRET_KEY;
const publishableKey = process.env.E2E_SUPABASE_PUBLISHABLE_KEY;
const businessId = process.env.E2E_BUSINESS_ID;

const ownerEmail = process.env.E2E_OWNER_EMAIL;
const ownerPassword = process.env.E2E_OWNER_PASSWORD;
const cajaEmail = process.env.E2E_CAJA_EMAIL;
const cajaPassword = process.env.E2E_CAJA_PASSWORD;

const SKIP_OWNER =
  'Faltan E2E_SUPABASE_URL, E2E_SUPABASE_PUBLISHABLE_KEY, E2E_OWNER_EMAIL y E2E_OWNER_PASSWORD';
const SKIP_CAJA =
  'Faltan E2E_SUPABASE_URL, E2E_SUPABASE_PUBLISHABLE_KEY, E2E_CAJA_EMAIL y E2E_CAJA_PASSWORD';
const SKIP_CARD =
  'Faltan E2E_SUPABASE_URL, E2E_SUPABASE_SECRET_KEY, E2E_SUPABASE_PUBLISHABLE_KEY y E2E_BUSINESS_ID (negocio con programa de sellos activo)';

// La app apunta a la misma base solo si E2E_SUPABASE_* está definida (ver playwright.config.ts).
const appUsesDb = Boolean(url && publishableKey);
const ownerEnabled = appUsesDb && Boolean(ownerEmail && ownerPassword);
const cajaEnabled = appUsesDb && Boolean(cajaEmail && cajaPassword);
const cardEnabled = Boolean(url && secretKey && publishableKey && businessId);

const BASE_URL = 'http://localhost:3000';

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  // Login unificado (CHUG-55): primero el correo; a una cuenta de negocio le pide contraseña.
  await page.getByLabel('Correo').fill(email);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

test('dueño: entra al panel y ve las secciones nuevas', async ({ page }) => {
  test.skip(!ownerEnabled, SKIP_OWNER);
  await login(page, ownerEmail!, ownerPassword!);

  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByRole('heading', { name: 'Métricas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'QR de alta' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Administrar promociones/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('switch', { name: /Limitar a 1 sello por cliente al día/ }),
  ).toBeVisible();
});

test('caja: entra a /caja y /panel la regresa a /caja', async ({ page }) => {
  test.skip(!cajaEnabled, SKIP_CAJA);
  await login(page, cajaEmail!, cajaPassword!);

  await expect(page).toHaveURL(/\/caja$/);
  await expect(page.getByRole('heading', { name: /^Caja:/ })).toBeVisible();

  await page.goto('/panel');
  await expect(page).toHaveURL(/\/caja$/);
});

test.describe('/tarjeta con cliente sintético', () => {
  const admin = cardEnabled
    ? createClient<Database>(url!, secretKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
  const suffix = randomBytes(4).toString('hex');
  const email = `e2e-card-${suffix}@example.com`;
  const password = randomBytes(18).toString('base64url');
  let userId = '';
  let sessionCookies: { name: string; value: string }[] = [];

  test.beforeAll(async () => {
    if (!cardEnabled) return;
    const created = await admin!.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error || !created.data.user) {
      throw new Error('E2E: falló la creación del cliente');
    }
    userId = created.data.user.id;

    // El aviso de privacidad aceptado es lo que /tarjeta exige para no mandar a /login.
    const profile = await admin!.from('profiles').upsert({
      id: userId,
      privacy_accepted_at: new Date().toISOString(),
      privacy_notice_version: 'e2e',
    });
    if (profile.error) throw new Error('E2E: falló el perfil del cliente');

    const enrollment = await admin!
      .from('enrollments')
      .insert({ business_id: businessId!, customer_id: userId });
    if (enrollment.error) throw new Error('E2E: falló la inscripción');

    const jar = new Map<string, string>();
    const browserLike = createServerClient(url!, publishableKey!, {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (cookies) => cookies.forEach((c) => jar.set(c.name, c.value)),
      },
    });
    const { error } = await browserLike.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error('E2E: falló el inicio de sesión del cliente');
    sessionCookies = [...jar].map(([name, value]) => ({ name, value }));
  });

  test.afterAll(async () => {
    if (!admin || !userId) return;
    // Borrar al usuario arrastra perfil e inscripción (cascada).
    await admin.auth.admin.deleteUser(userId);
  });

  test('se ve el QR y el progreso "k de N"', async ({ context, page }) => {
    test.skip(!cardEnabled, SKIP_CARD);
    await context.addCookies(
      sessionCookies.map((c) => ({ ...c, url: BASE_URL })),
    );

    await page.goto('/tarjeta');
    await expect(page.getByAltText('Tu QR de Chugi')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /^\d+ de \d+ sellos$/ }),
    ).toBeVisible();
  });
});
