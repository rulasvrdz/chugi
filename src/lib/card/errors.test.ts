import { describe, expect, it } from 'vitest';
import {
  BUSINESS_NOT_FOUND_MESSAGE,
  GENERIC_REDEMPTION_ERROR,
  describeEnrollError,
  describeRedemptionError,
} from './errors';

describe('describeRedemptionError', () => {
  it('faltan sellos', () => {
    expect(describeRedemptionError('not enough stamps: 2 of 4')).toBe(
      'Todavía no completas tus sellos para canjear.',
    );
  });

  it('sin programa activo', () => {
    expect(describeRedemptionError('no active stamp program')).toContain(
      'programa de sellos activo',
    );
  });

  it('cualquier otro error es genérico y no filtra el mensaje crudo', () => {
    const text = describeRedemptionError('relation "visits" does not exist');
    expect(text).toBe(GENERIC_REDEMPTION_ERROR);
    expect(text).not.toContain('visits');
    expect(describeRedemptionError(undefined)).toBe(GENERIC_REDEMPTION_ERROR);
  });
});

describe('describeEnrollError', () => {
  it('negocio inexistente o inactivo', () => {
    expect(describeEnrollError('business not found')).toBe(
      BUSINESS_NOT_FOUND_MESSAGE,
    );
  });

  it('otros errores son genéricos', () => {
    expect(describeEnrollError('boom')).toContain('No pudimos inscribirte');
    expect(describeEnrollError(undefined)).toContain('No pudimos inscribirte');
  });
});
