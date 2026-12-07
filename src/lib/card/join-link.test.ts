import { describe, expect, it } from 'vitest';
import { parseBusinessParam } from './join-link';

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
