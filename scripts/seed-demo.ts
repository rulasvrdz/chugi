// Datos de demostración para probar el flujo completo (S4 de docs/MVP-2-DIAS.md):
// 1 negocio, 1 sucursal, 1 programa activo (4 sellos), dueño, caja y 2 clientes inscritos.
//
//   pnpm demo:seed
//
// Es idempotente: lo que ya existe no se duplica ni se modifica, y las contraseñas solo se
// imprimen para las cuentas que se crean en esta corrida. Solo corre contra Supabase local o
// contra sellos-app (entorno de desarrollo): cualquier otro destino se rechaza. Los correos
// son ficticios (dominio .test) y nunca hay datos reales de clientes.
//
// Lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY de .env.local o del entorno. Usa
// service_role: solo se corre en una terminal de confianza.
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/supabase/database.types';
import { serverEnvSchema } from '../src/lib/supabase/env';
import { generatePassword } from './create-business.schema';

const DEV_PROJECT_REF = 'czaitalplpjykopzfrak';
const SLUG = 'cafe-demo';

const ACCOUNTS = [
  { label: 'Dueño', email: 'dueno@demo.chugi.test', role: 'owner' },
  { label: 'Caja', email: 'caja@demo.chugi.test', role: 'staff' },
] as const;
const CUSTOMERS = [
  { label: 'Cliente 1', email: 'cliente1@demo.chugi.test' },
  { label: 'Cliente 2', email: 'cliente2@demo.chugi.test' },
] as const;

function must<T>(
  step: string,
  result: { data: T; error: { message: string } | null },
): NonNullable<T> {
  if (result.error || result.data === null || result.data === undefined) {
    throw new Error(`${step}: ${result.error?.message ?? 'sin respuesta'}`);
  }
  return result.data;
}

function isDevTarget(url: string): boolean {
  const { hostname } = new URL(url);
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === `${DEV_PROJECT_REF}.supabase.co`
  );
}

async function main() {
  try {
    process.loadEnvFile('.env.local');
  } catch {
    // Sin .env.local se usan las variables que ya estén en el entorno.
  }

  const env = serverEnvSchema.safeParse(process.env);
  if (!env.success) {
    const missing = env.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(
      `Faltan o son inválidas estas variables: ${missing.join(', ')}`,
    );
  }
  if (!isDevTarget(env.data.NEXT_PUBLIC_SUPABASE_URL)) {
    throw new Error(
      'El seed solo corre contra Supabase local o sellos-app (desarrollo). Destino rechazado.',
    );
  }

  const supabase = createClient<Database>(
    env.data.NEXT_PUBLIC_SUPABASE_URL,
    env.data.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // Negocio
  const existing = await supabase
    .from('businesses')
    .select('id')
    .eq('slug', SLUG)
    .maybeSingle();
  if (existing.error) throw new Error(`negocio: ${existing.error.message}`);
  const businessId =
    existing.data?.id ??
    must(
      'negocio',
      await supabase
        .from('businesses')
        .insert({ name: 'Café Demo', slug: SLUG })
        .select('id')
        .single(),
    ).id;

  // Sucursal
  const locations = must(
    'sucursales',
    await supabase
      .from('locations')
      .select('id')
      .eq('business_id', businessId)
      .limit(1),
  );
  if (locations.length === 0) {
    must(
      'sucursal',
      await supabase
        .from('locations')
        .insert({ business_id: businessId, name: 'Matriz' })
        .select('id')
        .single(),
    );
  }

  // Programa activo (la base permite uno solo por negocio)
  const programs = must(
    'programa',
    await supabase
      .from('stamp_programs')
      .select('id')
      .eq('business_id', businessId)
      .eq('status', 'active')
      .limit(1),
  );
  if (programs.length === 0) {
    must(
      'programa',
      await supabase
        .from('stamp_programs')
        .insert({
          business_id: businessId,
          stamps_required: 4,
          stamp_ttl_days: 90,
          reward_description: 'Taco gratis',
          status: 'active',
        })
        .select('id')
        .single(),
    );
  }

  // Usuarios existentes, por correo
  const known = new Map<string, string>();
  const listed = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listed.error) throw new Error(`usuarios: ${listed.error.message}`);
  for (const user of listed.data.users) {
    if (user.email) known.set(user.email, user.id);
  }

  const printed: string[] = [];

  for (const account of ACCOUNTS) {
    let userId = known.get(account.email);
    if (!userId) {
      const password = generatePassword();
      const created = await supabase.auth.admin.createUser({
        email: account.email,
        password,
        email_confirm: true,
      });
      userId = must(`cuenta ${account.label}`, {
        data: created.data.user,
        error: created.error,
      }).id;
      printed.push(
        `  ${account.label}: ${account.email}  contraseña: ${password}`,
      );
    }
    must(
      `membresía ${account.label}`,
      await supabase
        .from('business_members')
        .upsert(
          { business_id: businessId, user_id: userId, role: account.role },
          { onConflict: 'business_id,user_id', ignoreDuplicates: true },
        )
        .select('id'),
    );
  }

  // Clientes: entran con código por correo, sin contraseña. Quedan inscritos para que su
  // tarjeta exista desde el primer día.
  for (const customer of CUSTOMERS) {
    let userId = known.get(customer.email);
    if (!userId) {
      const created = await supabase.auth.admin.createUser({
        email: customer.email,
        email_confirm: true,
      });
      userId = must(`cuenta ${customer.label}`, {
        data: created.data.user,
        error: created.error,
      }).id;
      printed.push(
        `  ${customer.label}: ${customer.email}  (entra con código)`,
      );
    }
    must(
      `inscripción ${customer.label}`,
      await supabase
        .from('enrollments')
        .upsert(
          { business_id: businessId, customer_id: userId },
          { onConflict: 'business_id,customer_id', ignoreDuplicates: true },
        )
        .select('id'),
    );
  }

  console.log(`Seed listo: ${SLUG} (${businessId}). Programa: 4 sellos.`);
  if (printed.length === 0) {
    console.log('Nada nuevo: todo ya existía.');
  } else {
    console.log('Cuentas creadas ahora:');
    for (const line of printed) console.log(line);
    console.log('Guarda las contraseñas ahora: no se vuelven a mostrar.');
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Error desconocido');
  process.exit(1);
});
