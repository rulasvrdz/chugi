import Link from 'next/link';
import { getEnrollQr } from './enroll-qr';

export async function EnrollQrSection({
  businessId,
  businessName,
}: {
  businessId: string;
  businessName: string;
}) {
  const qr = await getEnrollQr(businessId);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
        QR de alta
      </h2>
      {qr ? (
        <div className="flex flex-wrap items-start gap-4">
          {/* Fondo blanco fijo: el escáner necesita contraste, también en modo oscuro. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr.src}
            alt={`QR de alta de ${businessName}`}
            width={192}
            height={192}
            className="rounded-md bg-white"
          />
          <div className="flex min-w-0 flex-col gap-2 text-sm">
            <p className="text-zinc-600 dark:text-zinc-400">
              Tus clientes lo escanean para unirse. Copia el link o imprime el
              QR.
            </p>
            <input
              readOnly
              value={qr.url}
              aria-label="Link de alta"
              className="w-full max-w-md rounded-md border border-zinc-300 bg-transparent px-3 py-2 font-mono text-xs dark:border-zinc-700"
            />
            <Link href="/panel/qr-alta" className="underline">
              Imprimir
            </Link>
          </div>
        </div>
      ) : (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          No pudimos generar el QR. Recarga la página.
        </p>
      )}
    </section>
  );
}
