import { createClient } from '@/lib/supabase/server';
import { returningPercent, type DashboardMetrics } from '@/lib/panel/dashboard';

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail?: string;
}) {
  return (
    <div className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
      <dt className="text-sm text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      {detail ? (
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          {detail}
        </p>
      ) : null}
    </div>
  );
}

export async function MetricsSection({ businessId }: { businessId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('business_dashboard', {
    p_business_id: businessId,
  });

  const metrics = (Array.isArray(data) ? data[0] : data) as
    DashboardMetrics | null | undefined;

  if (error || !metrics) {
    return (
      <section aria-labelledby="metricas-titulo">
        <h2
          id="metricas-titulo"
          className="mb-2 text-sm font-medium text-zinc-600 dark:text-zinc-400"
        >
          Métricas
        </h2>
        <p role="alert" className="text-sm">
          No pudimos cargar las métricas.
        </p>
      </section>
    );
  }

  const returning = returningPercent(
    metrics.returning_customers_30d,
    metrics.customers_total,
  );
  const visitsDetail =
    metrics.visits_nfc_30d > 0
      ? `QR: ${metrics.visits_qr_30d} · NFC: ${metrics.visits_nfc_30d}`
      : undefined;

  const ages = [
    { label: 'Menores de 18', value: metrics.age_under_18 },
    { label: '18 a 24', value: metrics.age_18_24 },
    { label: '25 a 34', value: metrics.age_25_34 },
    { label: '35 a 44', value: metrics.age_35_44 },
    { label: '45 o más', value: metrics.age_45_plus },
    { label: 'Sin dato', value: metrics.age_unknown },
  ];
  const maxAge = Math.max(1, ...ages.map((a) => a.value));

  return (
    <section aria-labelledby="metricas-titulo" className="flex flex-col gap-4">
      <h2
        id="metricas-titulo"
        className="text-sm font-medium text-zinc-600 dark:text-zinc-400"
      >
        Métricas
      </h2>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label="Clientes registrados"
          value={metrics.customers_total}
        />
        <StatCard label="Visitas, 7 días" value={metrics.visits_7d} />
        <StatCard
          label="Visitas, 30 días"
          value={metrics.visits_30d}
          detail={visitsDetail}
        />
        <StatCard label="Sellos vigentes" value={metrics.active_stamps} />
        <StatCard
          label="Canjes validados"
          value={metrics.redemptions_redeemed}
        />
        <StatCard
          label="Clientes que regresan"
          value={`${returning}%`}
          detail="2 o más visitas en 30 días"
        />
      </dl>

      <div>
        <h3 className="mb-2 text-sm font-medium text-zinc-600 dark:text-zinc-400">
          Edad de los clientes
        </h3>
        <ul className="flex flex-col gap-2">
          {ages.map((age) => (
            <li
              key={age.label}
              className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2 text-sm"
            >
              <span>{age.label}</span>
              <span
                aria-hidden="true"
                className="h-3 rounded bg-zinc-100 dark:bg-zinc-800"
              >
                <span
                  className="block h-3 rounded bg-zinc-900 dark:bg-zinc-100"
                  style={{ width: `${(age.value / maxAge) * 100}%` }}
                />
              </span>
              <span className="text-right tabular-nums">{age.value}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
