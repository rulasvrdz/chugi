// Tiempo restante de un código de canje como m:ss. Se redondea hacia arriba para que el
// reloj no muestre 0:00 mientras todavía queda una fracción de segundo.
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}
