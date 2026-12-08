import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { NoAccess } from '@/components/no-access';
import { PageFallback } from '@/components/page-fallback';
import { SignOutButton } from '@/components/sign-out-button';
import { ROLE_LABELS } from '@/lib/auth/roles';
import { getPanelContext } from '@/lib/auth/session';
import { RedeemForm } from './redeem-form';
import { Scanner } from './scanner';

export const metadata = { title: 'Caja · Chugi' };

// /caja es para cualquier miembro del negocio: suma sellos escaneando el QR del cliente y
// confirma premios con su código de 6 dígitos. El QR rotativo (qr-panel) está desactivado en v1.
export default function CajaPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <CajaContent />
    </Suspense>
  );
}

async function CajaContent() {
  const ctx = await getPanelContext();
  if (!ctx) redirect('/login');

  const membership = ctx.memberships[0];
  if (!membership) return <NoAccess />;

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {ROLE_LABELS[membership.role]}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Caja: {membership.business.name}
          </h1>
        </div>
        <SignOutButton />
      </header>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Sumar sello</h2>
        <Scanner />
      </section>
      <section className="flex flex-col gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">Canjear premio</h2>
        <RedeemForm />
      </section>
    </main>
  );
}
