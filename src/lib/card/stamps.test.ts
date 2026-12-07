import { describe, expect, it } from 'vitest';
import { countAvailableStamps, type StampRow } from './stamps';

const now = new Date('2026-12-07T12:00:00Z');
const future = '2027-03-07T12:00:00Z';
const past = '2026-12-01T12:00:00Z';

function stamp(overrides: Partial<StampRow> = {}): StampRow {
  return {
    expires_at: future,
    redemption_id: null,
    redemptions: null,
    ...overrides,
  };
}

describe('countAvailableStamps', () => {
  it('cuenta los sellos libres y vigentes', () => {
    expect(countAvailableStamps([stamp(), stamp(), stamp()], now)).toBe(3);
  });

  it('no cuenta los vencidos', () => {
    expect(
      countAvailableStamps([stamp(), stamp({ expires_at: past })], now),
    ).toBe(1);
  });

  it('un sello amarrado a un canje pendiente sigue siendo del cliente', () => {
    const locked = stamp({
      redemption_id: 'r1',
      redemptions: { status: 'pending' },
    });
    expect(countAvailableStamps([locked], now)).toBe(1);
  });

  it('un sello amarrado a un canje vencido sigue siendo del cliente', () => {
    const locked = stamp({
      redemption_id: 'r1',
      redemptions: { status: 'expired' },
    });
    expect(countAvailableStamps([locked], now)).toBe(1);
  });

  it('un sello de un canje ya canjeado está consumido', () => {
    const spent = stamp({
      redemption_id: 'r1',
      redemptions: { status: 'redeemed' },
    });
    expect(countAvailableStamps([spent, stamp()], now)).toBe(1);
  });

  it('sin sellos devuelve 0', () => {
    expect(countAvailableStamps([], now)).toBe(0);
  });
});
