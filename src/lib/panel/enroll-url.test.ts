import { describe, expect, it } from 'vitest';
import { buildEnrollUrl } from './enroll-url';

const ID = '4f1c2a9e-7b3d-4c58-9a21-0e5d6f7a8b9c';

describe('buildEnrollUrl', () => {
  it('usa x-forwarded-host y x-forwarded-proto detrás de un proxy', () => {
    expect(
      buildEnrollUrl(
        {
          forwardedHost: 'chugi.rulasvrdz.com',
          host: 'interno:3000',
          forwardedProto: 'https',
        },
        ID,
      ),
    ).toBe(`https://chugi.rulasvrdz.com/registro?negocio=${ID}`);
  });

  it('usa host y https por defecto sin proxy', () => {
    expect(buildEnrollUrl({ host: 'chugi.rulasvrdz.com' }, ID)).toBe(
      `https://chugi.rulasvrdz.com/registro?negocio=${ID}`,
    );
  });

  it('respeta http en local con puerto', () => {
    expect(
      buildEnrollUrl({ host: 'localhost:3000', forwardedProto: 'http' }, ID),
    ).toBe(`http://localhost:3000/registro?negocio=${ID}`);
  });

  it('toma el primer valor de una lista', () => {
    expect(
      buildEnrollUrl(
        { forwardedHost: 'a.com, b.com', forwardedProto: 'https,http' },
        ID,
      ),
    ).toBe(`https://a.com/registro?negocio=${ID}`);
  });

  it('devuelve null sin host o con un host sospechoso', () => {
    expect(buildEnrollUrl({}, ID)).toBeNull();
    expect(buildEnrollUrl({ host: 'evil.com/x?y=' }, ID)).toBeNull();
    expect(buildEnrollUrl({ host: 'a b' }, ID)).toBeNull();
  });

  it('ignora protocolos raros', () => {
    expect(
      buildEnrollUrl({ host: 'a.com', forwardedProto: 'javascript' }, ID),
    ).toBe(`https://a.com/registro?negocio=${ID}`);
  });
});
