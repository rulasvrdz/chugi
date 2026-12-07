// Sellos que el cliente puede usar para canjear. request_redemption amarra los N sellos al
// canje y los libera al pedir otro código, así que un sello amarrado a un canje `pending` o
// `expired` sigue siendo del cliente. Solo uno `redeemed` queda consumido. Si la tarjeta
// contara únicamente los sellos libres, un código vencido dejaría al cliente en "0 sellos"
// y sin poder pedir otro.

export type StampRow = {
  expires_at: string;
  redemption_id: string | null;
  // Estado del canje al que está amarrado el sello (null si está libre).
  redemptions: { status: string } | null;
};

export function countAvailableStamps(rows: StampRow[], now: Date): number {
  const nowMs = now.getTime();
  return rows.filter((row) => {
    if (new Date(row.expires_at).getTime() <= nowMs) return false;
    if (row.redemption_id === null) return true;
    return row.redemptions?.status !== 'redeemed';
  }).length;
}
