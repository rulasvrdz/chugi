import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { PageFallback } from '@/components/page-fallback';
import { landingPath } from '@/lib/auth/roles';
import { getPanelContext } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { LoginForm } from './login-form';

export const metadata = { title: 'Iniciar sesión · Chugi' };

// Con Cache Components, leer cookies exige un <Suspense>: el esqueleto es estático y el
// contenido se resuelve por petición.
export default function LoginPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <LoginContent />
    </Suspense>
  );
}

async function LoginContent() {
  // Quien ya tiene sesión no necesita ver el formulario: el negocio va a su panel o caja, y
  // el cliente con el registro completo, a su tarjeta. Un registro a medias sí ve el login.
  const ctx = await getPanelContext();
  const first = ctx?.memberships[0];
  if (first) redirect(landingPath(first.role));
  if (ctx) {
    const supabase = await createClient();
    const { data: profile } = await supabase
      .from('profiles')
      .select('privacy_accepted_at')
      .eq('id', ctx.userId)
      .maybeSingle();
    if (profile?.privacy_accepted_at) redirect('/tarjeta');
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <LoginForm
        negocio={null}
        title="Iniciar sesión"
        subtitle="Escribe tu correo para continuar."
        resetHref="/login"
      />
    </main>
  );
}
