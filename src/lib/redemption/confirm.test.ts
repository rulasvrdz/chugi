import { describe, expect, it } from 'vitest';
import { describeConfirm, normalizeCode, type ConfirmRow } from './confirm';

describe('normalizeCode', () => {
  it('acepta 6 dígitos, con o sin espacios', () => {
    expect(normalizeCode('012345')).toBe('012345');
    expect(normalizeCode(' 123 456 ')).toBe('123456');
  });

  it('rechaza todo lo demás', () => {
    expect(normalizeCode('12345')).toBeNull();
    expect(normalizeCode('1234567')).toBeNull();
    expect(normalizeCode('12a456')).toBeNull();
    expect(normalizeCode('')).toBeNull();
  });
});

const row: ConfirmRow = {
  confirm_result: 'redeemed',
  confirm_type: 'program',
  confirm_reward: 'Taco gratis',
  confirm_customer_first_name: 'Ana',
};

describe('describeConfirm', () => {
  it('canje válido: premio y a quién entregarlo', () => {
    expect(describeConfirm(row)).toEqual({
      tone: 'success',
      title: '✅ Premio válido: Taco gratis',
      detail: 'Entrégalo a Ana.',
    });
  });

  it('sin nombre', () => {
    const msg = describeConfirm({ ...row, confirm_customer_first_name: null });
    expect(msg.detail).toBe('Entrega el premio al cliente.');
  });

  it('regalo de cumpleaños (sin premio del programa)', () => {
    const msg = describeConfirm({
      ...row,
      confirm_type: 'birthday',
      confirm_reward: null,
    });
    expect(msg.title).toBe('✅ Premio válido: Regalo de cumpleaños');
  });

  it('código no válido o vencido', () => {
    const msg = describeConfirm({
      ...row,
      confirm_result: 'invalid_or_expired',
    });
    expect(msg.tone).toBe('warning');
    expect(msg.title).toBe('Código no válido o vencido');
  });

  it('demasiados intentos', () => {
    const msg = describeConfirm({ ...row, confirm_result: 'rate_limited' });
    expect(msg.title).toBe('Demasiados intentos');
  });

  it('un resultado desconocido no se presenta como éxito', () => {
    expect(describeConfirm({ ...row, confirm_result: 'otro' }).tone).toBe(
      'warning',
    );
  });
});
