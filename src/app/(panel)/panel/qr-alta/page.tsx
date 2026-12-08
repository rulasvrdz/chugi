import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { NoAccess } from '@/components/no-access';
import { PageFallback } from '@/components/page-fallback';
import { getPanelContext } from '@/lib/auth/session';
import { getManagedBusiness } from '@/lib/panel/access';
import { getEnrollQr } from '../enroll-qr';

export const metadata = { title: 'QR de alta · Chugi' };

export default function EnrollQrPrintPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <EnrollQrPrintContent />
    </Suspense>
  );
}

async function EnrollQrPrintContent() {
  const ctx = await getPanelContext();
  if (!ctx) redirect('/login');
  if (ctx.memberships.length === 0) return <NoAccess />;
  const membership = await getManagedBusiness();
  if (!membership) redirect('/caja');

  const qr = await getEnrollQr(membership.business.id);
  if (!qr) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <p role="status">No pudimos generar el QR. Recarga la página.</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <Link href="/panel" className="text-sm underline print:hidden">
        ← Panel
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">
        {membership.business.name}
      </h1>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={qr.src}
        alt={`QR de alta de ${membership.business.name}`}
        width={480}
        height={480}
        className="size-80 rounded-md bg-white sm:size-[30rem] print:size-[30rem]"
      />
      <p className="text-xl">Escanéalo para unirte</p>
      <p className="text-sm text-zinc-600 dark:text-zinc-400 print:hidden">
        Usa el diálogo de impresión de tu navegador (Ctrl+P o Cmd+P).
      </p>
    </main>
  );
}
