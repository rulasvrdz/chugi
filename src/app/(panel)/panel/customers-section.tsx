import {
  formatDate,
  formatLastVisit,
  formatPhone,
  type CustomerRow,
} from '@/lib/panel/dashboard';
import { createClient } from '@/lib/supabase/server';

const HEADING_CLASS =
  'mb-2 text-sm font-medium text-zinc-600 dark:text-zinc-400';

export async function CustomersSection({ businessId }: { businessId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('business_customers', {
    p_business_id: businessId,
  });

  if (error || !data) {
    return (
      <section aria-labelledby="clientes-titulo">
        <h2 id="clientes-titulo" className={HEADING_CLASS}>
          Clientes
        </h2>
        <p role="alert" className="text-sm">
          No pudimos cargar los clientes.
        </p>
      </section>
    );
  }

  const customers = data as CustomerRow[];

  if (customers.length === 0) {
    return (
      <section aria-labelledby="clientes-titulo">
        <h2 id="clientes-titulo" className={HEADING_CLASS}>
          Clientes
        </h2>
        <p className="text-sm">Aún no hay clientes. Comparte el QR de alta.</p>
      </section>
    );
  }

  const now = new Date();

  return (
    <section aria-labelledby="clientes-titulo">
      <h2 id="clientes-titulo" className={HEADING_CLASS}>
        Clientes ({customers.length})
      </h2>

      {/* Móvil: lista de tarjetas */}
      <ul className="flex flex-col gap-3 md:hidden">
        {customers.map((c) => (
          <li
            key={c.enrollment_id}
            className="rounded-md border border-zinc-200 p-3 text-sm dark:border-zinc-800"
          >
            <p className="font-medium">{c.first_name || 'Sin nombre'}</p>
            <p className="text-zinc-600 dark:text-zinc-400">
              {formatPhone(c.phone)}
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
              <dt className="text-zinc-600 dark:text-zinc-400">Visitas</dt>
              <dd className="tabular-nums">{c.visits_total}</dd>
              <dt className="text-zinc-600 dark:text-zinc-400">
                Sellos vigentes
              </dt>
              <dd className="tabular-nums">{c.active_stamps}</dd>
              <dt className="text-zinc-600 dark:text-zinc-400">
                Última visita
              </dt>
              <dd>{formatLastVisit(c.last_visit_at, now)}</dd>
              <dt className="text-zinc-600 dark:text-zinc-400">Alta</dt>
              <dd>{formatDate(c.enrolled_at)}</dd>
            </dl>
          </li>
        ))}
      </ul>

      {/* Escritorio: tabla */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-600 dark:text-zinc-400">
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th scope="col" className="py-2 pr-4 font-medium">
                Nombre
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Teléfono
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Visitas
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Sellos vigentes
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Última visita
              </th>
              <th scope="col" className="py-2 font-medium">
                Alta
              </th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr
                key={c.enrollment_id}
                className="border-b border-zinc-100 dark:border-zinc-900"
              >
                <th scope="row" className="py-2 pr-4 font-medium">
                  {c.first_name || 'Sin nombre'}
                </th>
                <td className="py-2 pr-4">{formatPhone(c.phone)}</td>
                <td className="py-2 pr-4 tabular-nums">{c.visits_total}</td>
                <td className="py-2 pr-4 tabular-nums">{c.active_stamps}</td>
                <td className="py-2 pr-4">
                  {formatLastVisit(c.last_visit_at, now)}
                </td>
                <td className="py-2">{formatDate(c.enrolled_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
