import { describe, expect, it } from 'vitest';
import {
  loginCodeSchema,
  loginEmailSchema,
  loginSchema,
  toAccountKind,
} from './login-schema';

describe('loginSchema', () => {
  it('acepta correo y contraseña', () => {
    const result = loginSchema.safeParse({
      email: 'caja@ejemplo.com',
      password: 'una contraseña larga',
    });
    expect(result.success).toBe(true);
  });

  it('rechaza un correo inválido', () => {
    expect(
      loginSchema.safeParse({ email: 'no-es-correo', password: 'x' }).success,
    ).toBe(false);
  });

  it('rechaza contraseña vacía o ausente', () => {
    expect(
      loginSchema.safeParse({ email: 'caja@ejemplo.com', password: '' })
        .success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: 'caja@ejemplo.com', password: null })
        .success,
    ).toBe(false);
  });
});

describe('loginEmailSchema', () => {
  it('normaliza espacios y mayúsculas', () => {
    const result = loginEmailSchema.safeParse({
      email: '  Cliente@Ejemplo.COM ',
    });
    expect(result.success && result.data.email).toBe('cliente@ejemplo.com');
  });

  it('rechaza un correo inválido o ausente', () => {
    expect(loginEmailSchema.safeParse({ email: 'no-es-correo' }).success).toBe(
      false,
    );
    expect(loginEmailSchema.safeParse({ email: null }).success).toBe(false);
  });
});

describe('loginCodeSchema', () => {
  it('acepta un código de 6 dígitos', () => {
    expect(
      loginCodeSchema.safeParse({ email: 'a@ejemplo.com', token: '012345' })
        .success,
    ).toBe(true);
  });

  it('rechaza códigos de otro largo o con letras', () => {
    for (const token of ['12345', '1234567', '12a456', '']) {
      expect(
        loginCodeSchema.safeParse({ email: 'a@ejemplo.com', token }).success,
      ).toBe(false);
    }
  });
});

describe('toAccountKind', () => {
  it('respeta staff y customer', () => {
    expect(toAccountKind('staff')).toBe('staff');
    expect(toAccountKind('customer')).toBe('customer');
  });

  it('trata cualquier otro valor como sin cuenta', () => {
    for (const value of ['none', 'owner', '', null, undefined, 1]) {
      expect(toAccountKind(value)).toBe('none');
    }
  });
});
