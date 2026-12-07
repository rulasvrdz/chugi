import { Suspense } from 'react';
import { PageFallback } from '@/components/page-fallback';
import { parseBusinessParam } from '@/lib/card/join-link';
import { RegistroForm } from './registro-form';

export const metadata = { title: 'Registro · Chugi' };

// El QR de alta del negocio abre /registro?negocio=<uuid>. Leer searchParams es acceso
// dinámico, por eso vive dentro de Suspense (cacheComponents).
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
  const { negocio } = await searchParams;
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <RegistroForm negocio={parseBusinessParam(negocio)} />
    </main>
  );
}
