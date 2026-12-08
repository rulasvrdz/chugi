import { describe, expect, it } from 'vitest';
import {
  isoToLocalInput,
  localInputToIso,
  promotionFieldsSchema,
  promotionStatus,
  promotionToggleSchema,
} from './promotions';
import { describeStampLimit, stampLimitSchema } from './settings';

const valid = {
  title: 'Café gratis',
  body: '',
  startsAt: '2026-12-08T10:00',
  endsAt: '',
};

describe('localInputToIso / isoToLocalInput', () => {
  it('convierte hora de Ciudad de México a UTC (UTC-6)', () => {
    expect(localInputToIso('2026-12-08T10:00')).toBe(
      '2026-12-08T16:00:00.000Z',
    );
  });

  it('hace el camino de vuelta', () => {
    expect(isoToLocalInput('2026-12-08T16:00:00.000Z')).toBe(
      '2026-12-08T10:00',
    );
  });

  it('rechaza formatos y fechas imposibles', () => {
    expect(localInputToIso('mañana')).toBeNull();
    expect(localInputToIso('2026-02-31T10:00')).toBeNull();
    expect(localInputToIso('')).toBeNull();
  });
});

describe('promotionFieldsSchema', () => {
  it('acepta una promoción mínima', () => {
    const r = promotionFieldsSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.body).toBeNull();
      expect(r.data.endsAt).toBeNull();
      expect(r.data.startsAt).toBe('2026-12-08T16:00:00.000Z');
    }
  });

  it('acepta cuerpo y fin posteriores', () => {
    const r = promotionFieldsSchema.safeParse({
      ...valid,
      body: 'Solo hoy',
      endsAt: '2026-12-09T10:00',
    });
    expect(r.success).toBe(true);
  });

  it('rechaza título vacío o de más de 80', () => {
    expect(
      promotionFieldsSchema.safeParse({ ...valid, title: '  ' }).success,
    ).toBe(false);
    expect(
      promotionFieldsSchema.safeParse({ ...valid, title: 'x'.repeat(81) })
        .success,
    ).toBe(false);
    expect(
      promotionFieldsSchema.safeParse({ ...valid, title: 'x'.repeat(80) })
        .success,
    ).toBe(true);
  });

  it('rechaza cuerpo de más de 280', () => {
    expect(
      promotionFieldsSchema.safeParse({ ...valid, body: 'x'.repeat(281) })
        .success,
    ).toBe(false);
  });

  it('rechaza fin anterior o igual al inicio', () => {
    expect(
      promotionFieldsSchema.safeParse({ ...valid, endsAt: '2026-12-08T09:00' })
        .success,
    ).toBe(false);
    expect(
      promotionFieldsSchema.safeParse({ ...valid, endsAt: '2026-12-08T10:00' })
        .success,
    ).toBe(false);
  });

  it('rechaza inicio ausente o inválido', () => {
    expect(
      promotionFieldsSchema.safeParse({ ...valid, startsAt: '' }).success,
    ).toBe(false);
    expect(
      promotionFieldsSchema.safeParse({ ...valid, startsAt: 'hoy' }).success,
    ).toBe(false);
  });
});

describe('promotionToggleSchema', () => {
  const id = '4f1c2a9e-7b3d-4c58-9a21-0e5d6f7a8b9c';
  it('convierte el texto a booleano', () => {
    const r = promotionToggleSchema.safeParse({ id, active: 'false' });
    expect(r.success && r.data.active).toBe(false);
  });
  it('rechaza id o valor inválidos', () => {
    expect(
      promotionToggleSchema.safeParse({ id: 'x', active: 'true' }).success,
    ).toBe(false);
    expect(
      promotionToggleSchema.safeParse({ id, active: 'quizá' }).success,
    ).toBe(false);
  });
});

describe('promotionStatus', () => {
  const now = new Date('2026-12-08T12:00:00Z');
  const base = {
    active: true,
    starts_at: '2026-12-01T00:00:00Z',
    ends_at: null,
  };

  it('activa', () => {
    expect(promotionStatus(base, now)).toBe('active');
    expect(
      promotionStatus({ ...base, ends_at: '2026-12-09T00:00:00Z' }, now),
    ).toBe('active');
  });
  it('programada', () => {
    expect(
      promotionStatus({ ...base, starts_at: '2026-12-10T00:00:00Z' }, now),
    ).toBe('scheduled');
  });
  it('vencida', () => {
    expect(
      promotionStatus({ ...base, ends_at: '2026-12-07T00:00:00Z' }, now),
    ).toBe('expired');
  });
  it('pausada gana sobre las fechas', () => {
    expect(promotionStatus({ ...base, active: false }, now)).toBe('paused');
  });
});

describe('stampLimit', () => {
  it('valida un booleano', () => {
    expect(stampLimitSchema.safeParse({ enabled: true }).success).toBe(true);
    expect(stampLimitSchema.safeParse({ enabled: 'si' }).success).toBe(false);
  });
  it('describe cada estado', () => {
    expect(describeStampLimit(true)).toBe(
      'Activado: un sello por cliente al día',
    );
    expect(describeStampLimit(false)).toBe('Desactivado: varios sellos al día');
  });
});
