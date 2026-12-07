import { describe, expect, it } from 'vitest';
import { describeCardStatus } from './status';

// Solo se prueba la lógica (`ready`), no los textos: el tono lo decide el producto.
const reward = '1 café gratis';

describe('describeCardStatus', () => {
  it('sin sellos no puede canjear', () => {
    expect(describeCardStatus({ stamps: 0, required: 4, reward }).ready).toBe(
      false,
    );
  });

  it('a un sello de ganar todavía no puede canjear', () => {
    expect(describeCardStatus({ stamps: 3, required: 4, reward }).ready).toBe(
      false,
    );
  });

  it('con los sellos justos puede canjear', () => {
    expect(describeCardStatus({ stamps: 4, required: 4, reward }).ready).toBe(
      true,
    );
  });

  it('con más sellos de los necesarios también', () => {
    expect(describeCardStatus({ stamps: 6, required: 4, reward }).ready).toBe(
      true,
    );
  });

  it('siempre devuelve título y detalle con texto', () => {
    for (const stamps of [0, 1, 3, 4, 6]) {
      const status = describeCardStatus({ stamps, required: 4, reward });
      expect(status.title.length).toBeGreaterThan(0);
      expect(status.detail.length).toBeGreaterThan(0);
    }
  });
});
