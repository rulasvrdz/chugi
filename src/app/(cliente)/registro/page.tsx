import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { LoginForm } from '@/app/(panel)/login/login-form';
import { PageFallback } from '@/components/page-fallback';
import { AddCardForm } from './add-card-form';
import { parseBusinessParam } from '@/lib/card/join-link';
import { createClient } from '@/lib/supabase/server';

export const metadata = { title: 'Registro · Chugi' };

// El QR de alta del negocio abre /registro?negocio=<uuid>. Leer searchParams y cookies es
// acceso dinámico, por eso vive dentro de Suspense (cacheComponents).
export default function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ negocio?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<PageFallback />}>
      <RegistroContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RegistroContent({
  searchParams,
}: {
  searchParams: Promise<{ negocio?: string | string[] }>;
}) {
  const negocio = parseBusinessParam((await searchParams).negocio);
  const cardPath = negocio
    ? `/tarjeta?negocio=${encodeURIComponent(negocio)}`
    : '/tarjeta';

  // Un cliente con sesión y el registro completo no vuelve a registrarse: si ya tiene la
  // tarjeta de ese negocio la ve; si no, confirma con un botón para agregarla.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('privacy_accepted_at')
      .eq('id', user.id)
      .maybeSingle();
    if (profile?.privacy_accepted_at) {
      if (!negocio) redirect('/tarjeta');
      const { data: enrolled } = await supabase
        .from('enrollments')
        .select('id')
        .eq('customer_id', user.id)
        .eq('business_id', negocio)
        .maybeSingle();
      if (enrolled) redirect(cardPath);
      return (
        <main className="flex flex-1 flex-col items-center justify-center p-8">
          <AddCardForm negocio={negocio} />
        </main>
      );
    }
  }

  // Sin sesión: el mismo login unificado. Si el correo ya tiene cuenta solo pide el código.
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <LoginForm
        negocio={negocio}
        title="Crea tu tarjeta"
        subtitle="Escribe tu correo. Si ya tienes cuenta, solo te pedimos el código."
        resetHref={
          negocio
            ? `/registro?negocio=${encodeURIComponent(negocio)}`
            : '/registro'
        }
      />
    </main>
  );
}
