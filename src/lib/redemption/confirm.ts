import type { StampMessage } from '@/lib/stamp/messages';

// El staff puede teclear el código con espacios ("123 456"), como se lo dicta el cliente.
export function normalizeCode(text: string): string | null {
  const code = text.replace(/\s/g, '');
  return /^[0-9]{6}$/.test(code) ? code : null;
}

// Fila que devuelve confirm_redemption_by_code. Los tipos generados marcan todo como texto,
// pero el premio y el nombre pueden venir vacíos (canje fallido, cumpleaños, sin nombre).
export type ConfirmRow = {
  confirm_result: string;
  confirm_type: string | null;
  confirm_reward: string | null;
  confirm_customer_first_name: string | null;
};

const warning = (title: string, detail: string): StampMessage => ({
  tone: 'warning',
  title,
  detail,
});

export const INVALID_CODE_MESSAGE = warning(
  'Código no válido o vencido',
  'Pide al cliente que genere otro código desde su tarjeta.',
);

// La conexión se cortó después de enviar. Reintentar no entrega el premio dos veces, pero un
// "no válido" en el reintento puede significar que el primero sí se aplicó.
export const UNKNOWN_CONFIRM_MESSAGE = warning(
  'No sabemos si se aplicó',
  'Se perdió la conexión. Revisa la tarjeta del cliente: si bajaron sus sellos, el premio ya quedó canjeado.',
);

export function describeConfirm(row: ConfirmRow): StampMessage {
  if (row.confirm_result === 'redeemed') {
    const reward =
      row.confirm_type === 'birthday' || !row.confirm_reward
        ? 'Regalo de cumpleaños'
        : row.confirm_reward;
    return {
      tone: 'success',
      title: `✅ Premio válido: ${reward}`,
      detail: row.confirm_customer_first_name
        ? `Entrégalo a ${row.confirm_customer_first_name}.`
        : 'Entrega el premio al cliente.',
    };
  }
  if (row.confirm_result === 'invalid_or_expired') return INVALID_CODE_MESSAGE;
  if (row.confirm_result === 'rate_limited') {
    return warning(
      'Demasiados intentos',
      'Hubo varios códigos equivocados. Espera 10 minutos y vuelve a intentar.',
    );
  }
  return describeConfirmError();
}

// Cualquier error de la base o de la sesión; no se muestra el mensaje crudo.
export function describeConfirmError(): StampMessage {
  return warning(
    'No se pudo confirmar',
    'Revisa tu conexión o vuelve a iniciar sesión e intenta de nuevo.',
  );
}
