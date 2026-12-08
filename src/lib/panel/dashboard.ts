// Contrato de business_dashboard y business_customers (delta 3) y formato para el panel.
// Los tipos se escriben aquí hasta que se regeneren los de la base.

export type DashboardMetrics = {
  customers_total: number;
  visits_7d: number;
  visits_30d: number;
  visits_qr_30d: number;
  visits_nfc_30d: number;
  active_stamps: number;
  redemptions_redeemed: number;
  returning_customers_30d: number;
  age_under_18: number;
  age_18_24: number;
  age_25_34: number;
  age_35_44: number;
  age_45_plus: number;
  age_unknown: number;
};

export type CustomerRow = {
  enrollment_id: string;
  first_name: string | null;
  phone: string | null;
  visits_total: number;
  active_stamps: number;
  last_visit_at: string | null;
  enrolled_at: string;
};

const TIME_ZONE = 'America/Mexico_City';
const LOCALE = 'es-MX';

// Porcentaje entero de clientes con 2+ visitas en 30 días; 0 si no hay clientes.
export function returningPercent(
  returning: number,
  customersTotal: number,
): number {
  if (customersTotal <= 0) return 0;
  return Math.round((returning / customersTotal) * 100);
}

// Parte "yyyy-mm-dd" de una fecha en la zona del negocio.
function dayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function dayNumber(date: Date): number {
  const [y = 0, m = 1, d = 1] = dayKey(date).split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

// "Hoy", "Ayer", "Hace N días" (hasta 30) o fecha absoluta; null → "Sin visitas".
export function formatLastVisit(
  iso: string | null,
  now: Date = new Date(),
): string {
  if (!iso) return 'Sin visitas';
  const date = new Date(iso);
  const days = dayNumber(now) - dayNumber(date);
  if (days <= 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days <= 30) return `Hace ${days} días`;
  return formatDate(iso);
}

export function formatPhone(phone: string | null): string {
  return phone && phone.trim() !== '' ? phone : '—';
}
