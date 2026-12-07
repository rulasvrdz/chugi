// Traduce los errores de las funciones de la base a texto para el cliente. La regla vive en
// la base (request_redemption valida los sellos y el programa); aquí solo se presenta. No se
// devuelve el mensaje crudo: puede traer cifras internas o nombres de objetos.

export const GENERIC_REDEMPTION_ERROR =
  'No pudimos generar tu código. Intenta de nuevo.';

export function describeRedemptionError(message: string | undefined): string {
  if (!message) return GENERIC_REDEMPTION_ERROR;
  if (message.startsWith('not enough stamps')) {
    return 'Todavía no completas tus sellos para canjear.';
  }
  if (message.startsWith('no active stamp program')) {
    return 'Este negocio no tiene un programa de sellos activo por ahora.';
  }
  return GENERIC_REDEMPTION_ERROR;
}

export const BUSINESS_NOT_FOUND_MESSAGE =
  'Este QR ya no es válido. Pide uno nuevo al negocio.';

export function describeEnrollError(message: string | undefined): string {
  if (message?.startsWith('business not found')) {
    return BUSINESS_NOT_FOUND_MESSAGE;
  }
  return 'No pudimos inscribirte en el negocio. Intenta de nuevo.';
}
