import QRCode from 'qrcode';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { PageFallback } from '@/components/page-fallback';
import { countAvailableStamps } from '@/lib/card/stamps';
import { describeCardStatus } from '@/lib/card/status';
import { createClient } from '@/lib/supabase/server';
import { RedeemPanel } from './redeem-panel';
import { RotateButton } from './rotate-button';

export const metadata = { title: 'Mi tarjeta · Chugi' };

export default function TarjetaPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <TarjetaContent />
    </Suspense>
  );
}

function Message({ title, detail }: { title: string; detail: string }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <div role="status" className="flex max-w-sm flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-zinc-600 dark:text-zinc-400">{detail}</p>
      </div>
    </main>
  );
}

// El token del QR es un secreto del cliente: solo get_my_card lo entrega, y aquí solo se
// usa para dibujar el SVG en el servidor. No viaja a ningún componente de cliente ni a logs.
async function qrDataUri(token: string): Promise<string> {
  const svg = await QRCode.toString(`chugi:${token}`, {
    type: 'svg',
    margin: 2,
    errorCorrectionLevel: 'M',
  });
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function TarjetaContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/registro');

  // Sin aviso de privacidad aceptado el registro quedó a medias.
  const { data: profile } = await supabase
    .from('profiles')
    .select('privacy_accepted_at')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile?.privacy_accepted_at) redirect('/registro');

  // RLS limita las inscripciones a las del propio cliente. Piloto de 1 negocio: se muestra
  // la primera.
  const { data: enrollments } = await supabase
    .from('enrollments')
    .select('id, business_id, businesses(name)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1);
  const enrollment = enrollments?.[0];
  if (!enrollment) {
    return (
      <Message
        title="Escanea el QR del negocio"
        detail="Para tener tu tarjeta, escanea el QR de alta que te muestra el negocio."
      />
    );
  }

  const now = new Date();
  const [card, program, visits, promotions] = await Promise.all([
    supabase.rpc('get_my_card', { p_business_id: enrollment.business_id }),
    supabase
      .from('stamp_programs')
      .select('stamps_required, reward_description')
      .eq('business_id', enrollment.business_id)
      .eq('status', 'active')
      .maybeSingle(),
    supabase
      .from('visits')
      .select('expires_at, redemption_id, redemptions(status)')
      .eq('enrollment_id', enrollment.id)
      .eq('status', 'confirmed')
      .gt('expires_at', now.toISOString()),
    supabase
      .from('promotions')
      .select('id, title, body')
      .eq('business_id', enrollment.business_id)
      .order('created_at', { ascending: false }),
  ]);

  const token = card.data?.[0]?.card_qr_token;
  if (!token) {
    return (
      <Message
        title="No pudimos cargar tu tarjeta"
        detail="Intenta de nuevo en un momento."
      />
    );
  }
  if (!program.data) {
    return (
      <Message
        title="Este negocio aún no tiene programa de sellos"
        detail="Vuelve más tarde."
      />
    );
  }

  const { stamps_required: required, reward_description: reward } =
    program.data;
  const stamps = countAvailableStamps(visits.data ?? [], now);
  const status = describeCardStatus({ stamps, required, reward });
  const filled = Math.min(stamps, required);
  const qrSrc = await qrDataUri(token);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6 p-8">
      <header>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {enrollment.businesses?.name}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {status.title}
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">{status.detail}</p>
      </header>

      <ol
        aria-label={`${filled} de ${required} sellos`}
        className="flex flex-wrap gap-2"
      >
        {Array.from({ length: required }, (_, index) => (
          <li
            key={index}
            className={`size-8 rounded-full border-2 ${
              index < filled
                ? 'border-emerald-600 bg-emerald-600'
                : 'border-zinc-300 dark:border-zinc-700'
            }`}
          />
        ))}
      </ol>

      <section className="flex flex-col items-center gap-2">
        {/* Fondo blanco fijo: el escáner necesita contraste, también en modo oscuro. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qrSrc}
          alt="Tu QR de Chugi"
          width={256}
          height={256}
          className="rounded-md bg-white"
        />
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Muéstraselo al personal para sumar tu sello.
        </p>
      </section>

      <RedeemPanel enrollmentId={enrollment.id} ready={status.ready} />

      {promotions.data && promotions.data.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Promociones</h2>
          <ul className="flex flex-col gap-2">
            {promotions.data.map((promo) => (
              <li
                key={promo.id}
                className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800"
              >
                <p className="font-medium">{promo.title}</p>
                {promo.body ? (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {promo.body}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <RotateButton enrollmentId={enrollment.id} />
    </main>
  );
}
