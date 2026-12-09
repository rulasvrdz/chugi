import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { PageFallback } from '@/components/page-fallback';
import { SignOutButton } from '@/components/sign-out-button';
import { createClient } from '@/lib/supabase/server';
import { LinkCardScanner } from './link-card-scanner';

export const metadata = { title: 'Mi perfil · Chugi' };

export default function PerfilPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <PerfilContent />
    </Suspense>
  );
}

// Perfil del cliente (CHUG-55): sus tarjetas, una por negocio, y "Vincular tarjeta" para
// agregar otra con el QR de alta. RLS limita las inscripciones a las del propio cliente.
async function PerfilContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('first_name, privacy_accepted_at')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile?.privacy_accepted_at) redirect('/login');

  const { data: enrollments } = await supabase
    .from('enrollments')
    .select('id, business_id, businesses(name)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: true });
  const cards = enrollments ?? [];

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 p-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {user.email}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {profile.first_name ? `Hola, ${profile.first_name}` : 'Mi perfil'}
          </h1>
        </div>
        <SignOutButton />
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Mis tarjetas</h2>
        {cards.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Aún no tienes tarjetas. Escanea el QR de alta del negocio para
            agregar la primera.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {cards.map((card) => (
              <li key={card.id}>
                <Link
                  href={`/tarjeta?negocio=${card.business_id}`}
                  className="block rounded-md border border-zinc-200 p-3 font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                >
                  {card.businesses?.name ?? 'Negocio'}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <LinkCardScanner />
    </main>
  );
}
