import { z } from 'zod';

export const PANEL_TIME_ZONE = 'America/Mexico_City';

// --- Zona horaria -----------------------------------------------------------------------------

type Parts = [number, number, number, number, number, number];

function zonedParts(utcMs: number): Parts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: PANEL_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return [
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  ];
}

function offsetMs(utcMs: number): number {
  const [y, mo, d, h, mi, s] = zonedParts(utcMs);
  return Date.UTC(y, mo, d, h, mi, s) - Math.floor(utcMs / 1000) * 1000;
}

const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

// "2026-12-08T14:30" (hora de Ciudad de México, como la entrega <input type="datetime-local">)
// a ISO UTC. Null si no tiene esa forma o no es una fecha real.
export function localInputToIso(value: string): string | null {
  const match = LOCAL_INPUT.exec(value);
  if (!match) return null;
  const [y = 0, mo = 0, d = 0, h = 0, mi = 0] = match.slice(1).map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(asUtc);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== d ||
    check.getUTCHours() !== h
  ) {
    return null;
  }
  let result = asUtc - offsetMs(asUtc);
  result = asUtc - offsetMs(result);
  return new Date(result).toISOString();
}

// ISO UTC a "YYYY-MM-DDTHH:mm" en hora de Ciudad de México, para el valor del input.
export function isoToLocalInput(iso: string): string {
  const [y, mo, d, h, mi] = zonedParts(new Date(iso).getTime());
  const p = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${p(y, 4)}-${p(mo + 1)}-${p(d)}T${p(h)}:${p(mi)}`;
}

// Fecha legible en hora de Ciudad de México, p. ej. "8 dic 2026, 14:30".
export function formatPanelDate(iso: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: PANEL_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

// --- Esquemas ---------------------------------------------------------------------------------

const localDate = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const iso = localInputToIso(value);
    if (!iso) {
      ctx.addIssue({ code: 'custom', message: 'Fecha no válida.' });
      return z.NEVER;
    }
    return iso;
  });

const optionalLocalDate = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === '') return null;
    const iso = localInputToIso(value);
    if (!iso) {
      ctx.addIssue({ code: 'custom', message: 'Fecha no válida.' });
      return z.NEVER;
    }
    return iso;
  });

export const promotionFieldsSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Escribe un título.')
      .max(80, 'El título admite hasta 80 caracteres.'),
    body: z
      .string()
      .trim()
      .max(280, 'El texto admite hasta 280 caracteres.')
      .transform((value) => (value === '' ? null : value)),
    startsAt: localDate,
    endsAt: optionalLocalDate,
  })
  .refine((v) => v.endsAt === null || v.endsAt > v.startsAt, {
    path: ['endsAt'],
    message: 'El fin debe ser posterior al inicio.',
  });

export type PromotionFields = z.output<typeof promotionFieldsSchema>;

export const promotionUpdateSchema = z.object({
  id: z.uuid(),
});

export const promotionToggleSchema = z.object({
  id: z.uuid(),
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

// --- Estado -----------------------------------------------------------------------------------

export type PromotionStatus = 'active' | 'scheduled' | 'expired' | 'paused';

export const PROMOTION_STATUS_LABELS: Record<PromotionStatus, string> = {
  active: 'Activa',
  scheduled: 'Programada',
  expired: 'Vencida',
  paused: 'Pausada',
};

export function promotionStatus(
  promo: { active: boolean; starts_at: string; ends_at: string | null },
  now: Date,
): PromotionStatus {
  if (!promo.active) return 'paused';
  if (new Date(promo.starts_at) > now) return 'scheduled';
  if (promo.ends_at && new Date(promo.ends_at) <= now) return 'expired';
  return 'active';
}
