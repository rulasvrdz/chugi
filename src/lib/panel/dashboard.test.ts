import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatLastVisit,
  formatPhone,
  returningPercent,
} from './dashboard';

describe('returningPercent', () => {
  it('0 si no hay clientes', () => {
    expect(returningPercent(0, 0)).toBe(0);
    expect(returningPercent(3, 0)).toBe(0);
  });

  it('redondea a entero', () => {
    expect(returningPercent(1, 3)).toBe(33);
    expect(returningPercent(2, 3)).toBe(67);
    expect(returningPercent(5, 5)).toBe(100);
  });
});

describe('formatLastVisit', () => {
  const now = new Date('2026-12-08T18:00:00Z'); // 12:00 en CDMX

  it('sin visitas', () => {
    expect(formatLastVisit(null, now)).toBe('Sin visitas');
  });

  it('hoy y ayer según el día en CDMX', () => {
    expect(formatLastVisit('2026-12-08T07:00:00Z', now)).toBe('Hoy');
    // 2026-12-08T03:00Z es el 7 en CDMX (UTC-6).
    expect(formatLastVisit('2026-12-08T03:00:00Z', now)).toBe('Ayer');
  });

  it('hace N días y fecha absoluta después de 30', () => {
    expect(formatLastVisit('2026-12-03T18:00:00Z', now)).toBe('Hace 5 días');
    expect(formatLastVisit('2026-10-01T18:00:00Z', now)).toBe(
      formatDate('2026-10-01T18:00:00Z'),
    );
  });
});

describe('formatDate', () => {
  it('usa la zona de CDMX', () => {
    expect(formatDate('2026-12-08T03:00:00Z')).toContain('7');
  });
});

describe('formatPhone', () => {
  it('null o vacío → guion', () => {
    expect(formatPhone(null)).toBe('—');
    expect(formatPhone('')).toBe('—');
  });

  it('devuelve el teléfono completo', () => {
    expect(formatPhone('+525512345678')).toBe('+525512345678');
  });
});
