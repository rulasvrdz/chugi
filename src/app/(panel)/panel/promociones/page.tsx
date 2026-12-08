import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { NoAccess } from '@/components/no-access';
import { PageFallback } from '@/components/page-fallback';
import { getManagedBusiness } from '@/lib/panel/access';
import { getPanelContext } from '@/lib/auth/session';
import {
  formatPanelDate,
  isoToLocalInput,
  PROMOTION_STATUS_LABELS,
  promotionStatus,
  type PromotionStatus,
} from '@/lib/panel/promotions';
import { createClient } from '@/lib/supabase/server';
import { PromotionForm } from './promotion-form';
import { PromotionDeleteButton } from './delete-button';
import { PromotionToggleButton } from './toggle-button';

export const metadata = { title: 'Promociones · Chugi' };

const STATUS_STYLES: Record<PromotionStatus, string> = {
  active:
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100',
  scheduled: 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100',
  expired: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  paused: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100',
};

export default function PromotionsPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <PromotionsContent />
    </Suspense>
  );
}

async function PromotionsContent() {
  const ctx = await getPanelContext();
  if (!ctx) redirect('/login');
  if (ctx.memberships.length === 0) return <NoAccess />;
  const membership = await getManagedBusiness();
  if (!membership) redirect('/caja');

  const supabase = await createClient();
  const { data } = await supabase
    .from('promotions')
    .select('id, title, body, starts_at, ends_at, active')
    .eq('business_id', membership.business.id)
    .order('created_at', { ascending: false });
  const promotions = data ?? [];
  const now = new Date();

  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <header className="flex flex-col gap-2">
        <Link href="/panel" className="text-sm underline">
          ← Panel
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Promociones</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {membership.business.name} · Los clientes ven en su tarjeta las
          promociones activas. Horario de Ciudad de México.
        </p>
      </header>

      <section className="max-w-xl">
        <h2 className="mb-2 font-medium">Nueva promoción</h2>
        <PromotionForm />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Todas las promociones</h2>
        {promotions.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Aún no hay promociones.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {promotions.map((promo) => {
              const status = promotionStatus(promo, now);
              return (
                <li
                  key={promo.id}
                  className="flex flex-col gap-2 rounded-md border border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{promo.title}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
                    >
                      {PROMOTION_STATUS_LABELS[status]}
                    </span>
                  </div>
                  {promo.body ? (
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      {promo.body}
                    </p>
                  ) : null}
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Del {formatPanelDate(promo.starts_at)}{' '}
                    {promo.ends_at
                      ? `al ${formatPanelDate(promo.ends_at)}`
                      : '(sin fecha de fin)'}
                  </p>
                  <div className="flex flex-wrap items-start gap-4">
                    <PromotionToggleButton
                      id={promo.id}
                      active={promo.active}
                    />
                    <PromotionDeleteButton id={promo.id} />
                  </div>
                  <details>
                    <summary className="cursor-pointer text-sm underline">
                      Editar
                    </summary>
                    <div className="mt-3 max-w-xl">
                      <PromotionForm
                        values={{
                          id: promo.id,
                          title: promo.title,
                          body: promo.body ?? '',
                          startsAt: isoToLocalInput(promo.starts_at),
                          endsAt: promo.ends_at
                            ? isoToLocalInput(promo.ends_at)
                            : '',
                        }}
                      />
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
