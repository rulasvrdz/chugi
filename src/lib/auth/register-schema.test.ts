import { describe, expect, it } from 'vitest';
import { isMinor, parseRegistration } from './register-schema';

const TODAY = '2026-12-01';
const base = {
  email: 'cliente@ejemplo.com',
  token: '123456',
  birthdate: '2000-05-17',
  firstName: 'Ana',
  acceptPrivacy: true,
  marketing: true,
  guardianOk: false,
};

describe('isMinor', () => {
  it('el día que cumple 18 ya es adulto', () => {
    expect(isMinor('2008-12-01', TODAY)).toBe(false);
  });
  it('el día antes de cumplir 18 todavía es menor', () => {
    expect(isMinor('2008-12-02', TODAY)).toBe(true);
  });
  it('el 29-feb cae en 28-feb en años no bisiestos', () => {
    expect(isMinor('2010-02-28', '2028-02-29')).toBe(false);
    expect(isMinor('2010-03-01', '2028-02-29')).toBe(true);
  });
});

describe('parseRegistration', () => {
  it('acepta a un adulto con marketing', () => {
    const result = parseRegistration(base, TODAY);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.marketing).toBe(true);
      expect(result.data.isMinor).toBe(false);
    }
  });

  it('un menor sin autorización del tutor es rechazado', () => {
    const result = parseRegistration(
      { ...base, birthdate: '2012-01-01' },
      TODAY,
    );
    expect(result.ok).toBe(false);
  });

  it('un menor con tutor se acepta y el marketing se fuerza a false', () => {
    const result = parseRegistration(
      { ...base, birthdate: '2012-01-01', guardianOk: true },
      TODAY,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.marketing).toBe(false);
      expect(result.data.isMinor).toBe(true);
    }
  });

  it('rechaza una fecha futura o inexistente', () => {
    expect(
      parseRegistration({ ...base, birthdate: '2026-12-02' }, TODAY).ok,
    ).toBe(false);
    expect(
      parseRegistration({ ...base, birthdate: '2001-02-30' }, TODAY).ok,
    ).toBe(false);
    expect(
      parseRegistration({ ...base, birthdate: '1800-01-01' }, TODAY).ok,
    ).toBe(false);
  });

  it('exige aceptar el aviso de privacidad', () => {
    expect(parseRegistration({ ...base, acceptPrivacy: false }, TODAY).ok).toBe(
      false,
    );
  });

  it('el código debe ser de 6 dígitos', () => {
    expect(parseRegistration({ ...base, token: '12345' }, TODAY).ok).toBe(
      false,
    );
    expect(parseRegistration({ ...base, token: 'abcdef' }, TODAY).ok).toBe(
      false,
    );
  });

  it('el nombre vacío queda como null', () => {
    const result = parseRegistration({ ...base, firstName: '  ' }, TODAY);
    expect(result.ok && result.data.firstName).toBe(null);
  });
});
