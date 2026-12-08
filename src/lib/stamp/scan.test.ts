import { describe, expect, it } from 'vitest';
import {
  describeCameraError,
  describeScan,
  describeScanError,
  parseQrPayload,
  type ScanRow,
} from './scan';

const token = 'a'.repeat(32) + '0'.repeat(32);

describe('parseQrPayload', () => {
  it('extrae el token de un QR de Chugi', () => {
    expect(parseQrPayload(`chugi:${token}`)).toBe(token);
  });

  it('descarta cualquier otro QR', () => {
    expect(parseQrPayload('https://example.com/menu')).toBeNull();
    expect(parseQrPayload(token)).toBeNull();
    expect(parseQrPayload(`chugi:${token}ff`)).toBeNull();
    expect(parseQrPayload(`chugi:${'z'.repeat(64)}`)).toBeNull();
    expect(parseQrPayload('chugi:')).toBeNull();
  });
});

const row: ScanRow = {
  stamp_result: 'granted',
  stamps_count: 2,
  stamps_target: 4,
  reward: 'Taco gratis',
  customer_first_name: 'Ana',
  customer_phone_masked: '•••• 1234',
};

describe('describeScan', () => {
  it('sello otorgado: avance y quién es', () => {
    expect(describeScan(row)).toEqual({
      tone: 'success',
      title: '✅ Sello 2 de 4',
      detail: 'Ana · •••• 1234',
    });
  });

  it('sin nombre ni teléfono (desarrollo)', () => {
    const msg = describeScan({
      ...row,
      customer_first_name: null,
      customer_phone_masked: null,
    });
    expect(msg.detail).toBe('Sello registrado.');
  });

  it('avisa cuando el premio está listo', () => {
    const msg = describeScan({ ...row, stamps_count: 4 });
    expect(msg.detail).toContain('Premio listo: Taco gratis.');
  });

  it('con más sellos de los necesarios no muestra "5 de 4"', () => {
    const msg = describeScan({ ...row, stamps_count: 5 });
    expect(msg.title).toBe('✅ Sello registrado (lleva 5)');
    expect(msg.detail).toContain('Premio listo');
  });

  it('ya tiene sello hoy', () => {
    const msg = describeScan({ ...row, stamp_result: 'already_today' });
    expect(msg.tone).toBe('info');
    expect(msg.title).toBe('Ya tiene sello hoy');
    expect(msg.detail).toContain('Lleva 2 de 4');
  });

  it('un resultado desconocido no se presenta como éxito', () => {
    expect(describeScan({ ...row, stamp_result: 'otro' }).tone).toBe('warning');
  });
});

describe('describeScanError', () => {
  it('QR de otro negocio o revocado', () => {
    expect(describeScanError('invalid qr token').title).toBe('QR no válido');
  });

  it('sin programa activo', () => {
    expect(describeScanError('no active stamp program').title).toBe(
      'Sin programa activo',
    );
  });

  it('cualquier otro error no filtra el mensaje crudo', () => {
    const msg = describeScanError('relation "visits" does not exist');
    expect(msg.detail).not.toContain('visits');
    expect(msg.tone).toBe('warning');
  });
});

describe('describeCameraError', () => {
  it('distingue permiso negado de falta de cámara', () => {
    expect(describeCameraError('NotAllowedError').title).toBe(
      'Falta el permiso de cámara',
    );
    expect(describeCameraError('NotFoundError').title).toBe('No hay cámara');
  });

  it('cualquier otra falla tiene un mensaje genérico', () => {
    expect(describeCameraError(undefined).title).toBe(
      'No se pudo abrir la cámara',
    );
  });
});
