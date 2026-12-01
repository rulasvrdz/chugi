import { z } from 'zod';

// Versión del aviso de privacidad que el cliente acepta al registrarse. Se guarda en
// profiles.privacy_notice_version. Súbela cada vez que cambie /privacidad.
export const PRIVACY_NOTICE_VERSION = '2026-12-v0';

const MINIMUM_BIRTHDATE = '1900-01-01';

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

// Menor de 18 si nació después de (hoy - 18 años). Coincide con el trigger de la base
// (profiles_guard_changes): el 29-feb cae en 28-feb en los años que no son bisiestos.
export function isMinor(birthdate: string, today: string): boolean {
  const [year = 0, month = 0, day = 0] = today.split('-').map(Number);
  const cutoffYear = year - 18;
  const leap =
    (cutoffYear % 4 === 0 && cutoffYear % 100 !== 0) || cutoffYear % 400 === 0;
  const cutoffDay = month === 2 && day === 29 && !leap ? 28 : day;
  const cutoff = [
    String(cutoffYear).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(cutoffDay).padStart(2, '0'),
  ].join('-');
  return birthdate > cutoff;
}

function isRealDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && todayIso(parsed) === value;
}

export const emailSchema = z.object({ email: z.email().max(254) });

const registrationFields = z.object({
  email: z.email().max(254),
  token: z.string().regex(/^[0-9]{6}$/, 'El código es de 6 dígitos'),
  birthdate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'),
  firstName: z
    .string()
    .trim()
    .max(40)
    .transform((value) => (value === '' ? null : value)),
  acceptPrivacy: z.boolean(),
  marketing: z.boolean(),
  guardianOk: z.boolean(),
});

export type Registration = {
  email: string;
  token: string;
  birthdate: string;
  firstName: string | null;
  acceptPrivacy: true;
  marketing: boolean;
  isMinor: boolean;
};

// Valida el formulario de registro. Reglas que la base también hace cumplir (el cumpleaños
// no puede ser futuro y los menores no activan marketing); aquí solo dan un error legible.
export function parseRegistration(
  input: unknown,
  today: string = todayIso(),
): { ok: true; data: Registration } | { ok: false; message: string } {
  const parsed = registrationFields.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: 'Revisa los datos del formulario.' };
  }
  const value = parsed.data;

  if (
    !isRealDate(value.birthdate) ||
    value.birthdate > today ||
    value.birthdate < MINIMUM_BIRTHDATE
  ) {
    return { ok: false, message: 'La fecha de cumpleaños no es válida.' };
  }
  if (!value.acceptPrivacy) {
    return { ok: false, message: 'Debes aceptar el aviso de privacidad.' };
  }

  const minor = isMinor(value.birthdate, today);
  if (minor && !value.guardianOk) {
    return {
      ok: false,
      message: 'Si eres menor de 18 años, tu tutor debe autorizarlo.',
    };
  }

  return {
    ok: true,
    data: {
      email: value.email,
      token: value.token,
      birthdate: value.birthdate,
      firstName: value.firstName,
      acceptPrivacy: true,
      // Los menores no activan marketing, aunque marquen la casilla.
      marketing: minor ? false : value.marketing,
      isMinor: minor,
    },
  };
}
