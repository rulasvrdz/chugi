import { describe, expect, it } from 'vitest';
import { formatRemaining } from './countdown';

describe('formatRemaining', () => {
  it('5 minutos exactos', () => {
    expect(formatRemaining(300_000)).toBe('5:00');
  });

  it('redondea hacia arriba la fracción de segundo', () => {
    expect(formatRemaining(299_001)).toBe('5:00');
    expect(formatRemaining(298_999)).toBe('4:59');
  });

  it('rellena los segundos a dos dígitos', () => {
    expect(formatRemaining(61_000)).toBe('1:01');
    expect(formatRemaining(9_000)).toBe('0:09');
  });

  it('nunca es negativo', () => {
    expect(formatRemaining(0)).toBe('0:00');
    expect(formatRemaining(-5_000)).toBe('0:00');
  });
});
