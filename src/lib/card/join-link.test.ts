import { describe, expect, it } from 'vitest';
import { parseBusinessParam, parseJoinUrl } from './join-link';

const ID = '4f1c2a9e-7b3d-4c58-9a21-0e5d6f7a8b9c';

describe('parseBusinessParam', () => {
  it('acepta un uuid', () => {
    expect(parseBusinessParam(ID)).toBe(ID);
  });

  it('toma el primero si el parámetro viene repetido', () => {
    expect(parseBusinessParam([ID, 'otro'])).toBe(ID);
  });

  it('rechaza lo que no es uuid', () => {
    expect(parseBusinessParam('cafe-demo')).toBeNull();
    expect(parseBusinessParam("'; drop table businesses;--")).toBeNull();
    expect(parseBusinessParam('')).toBeNull();
  });

  it('rechaza valores ausentes o de otro tipo', () => {
    expect(parseBusinessParam(undefined)).toBeNull();
    expect(parseBusinessParam(null)).toBeNull();
    expect(parseBusinessParam(42)).toBeNull();
    expect(parseBusinessParam([])).toBeNull();
  });
});

describe('parseJoinUrl', () => {
  it('toma el id del QR de alta', () => {
    expect(
      parseJoinUrl(`https://chugi.rulasvrdz.com/registro?negocio=${ID}`),
    ).toBe(ID);
    expect(parseJoinUrl(` http://localhost:3000/registro?negocio=${ID} `)).toBe(
      ID,
    );
  });

  it('rechaza otras rutas, esquemas o ids inválidos', () => {
    expect(
      parseJoinUrl(`https://chugi.rulasvrdz.com/tarjeta?negocio=${ID}`),
    ).toBe(null);
    expect(parseJoinUrl(`javascript:alert(1)//registro?negocio=${ID}`)).toBe(
      null,
    );
    expect(
      parseJoinUrl('https://chugi.rulasvrdz.com/registro?negocio=abc'),
    ).toBe(null);
    expect(parseJoinUrl('https://chugi.rulasvrdz.com/registro')).toBe(null);
  });

  it('rechaza lo que no es URL, como el QR de la tarjeta del cliente', () => {
    expect(parseJoinUrl('chugi:token-secreto')).toBe(null);
    expect(parseJoinUrl('hola')).toBe(null);
    expect(parseJoinUrl('')).toBe(null);
  });
});
