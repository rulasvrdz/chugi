import type { StampMessage } from './messages';

// El QR del cliente es "chugi:<token>", con un token de 64 hex (enrollments.qr_token).
// Cualquier otro QR (un menú, un pago, un enlace) se descarta sin llamar al servidor.
const QR_PAYLOAD = /^chugi:([0-9a-f]{64})$/;

export function parseQrPayload(text: string): string | null {
  return QR_PAYLOAD.exec(text)?.[1] ?? null;
}

// Fila que devuelve la función grant_stamp. El nombre y el teléfono pueden venir vacíos
// (nombre opcional; en desarrollo el cliente se registra con correo y no hay teléfono).
export type ScanRow = {
  stamp_result: string;
  stamps_count: number;
  stamps_target: number;
  reward: string;
  customer_first_name: string | null;
  customer_phone_masked: string | null;
};

// Texto para el staff. La regla (cuántos sellos, 1 por día) la aplica la base; aquí solo se
// presenta. El teléfono llega ya enmascarado desde la base.
export function describeScan(row: ScanRow): StampMessage {
  const who = [row.customer_first_name, row.customer_phone_masked]
    .filter(Boolean)
    .join(' · ');
  const won = row.stamps_count >= row.stamps_target;
  const progress = `${row.stamps_count} de ${row.stamps_target}`;
  const lines = [who, won ? `Premio listo: ${row.reward}.` : '']
    .filter(Boolean)
    .join(' · ');

  if (row.stamp_result === 'granted') {
    return {
      tone: 'success',
      // Los sellos se acumulan después de ganar: "5 de 4" confundiría al staff.
      title:
        row.stamps_count > row.stamps_target
          ? `✅ Sello registrado (lleva ${row.stamps_count})`
          : `✅ Sello ${progress}`,
      detail: lines || 'Sello registrado.',
    };
  }
  if (row.stamp_result === 'already_today') {
    return {
      tone: 'info',
      title: 'Ya tiene sello hoy',
      detail: [`Lleva ${progress}`, lines].filter(Boolean).join(' · '),
    };
  }
  return describeScanError(undefined);
}

export function describeScanError(message: string | undefined): StampMessage {
  const warning = (title: string, detail: string): StampMessage => ({
    tone: 'warning',
    title,
    detail,
  });

  if (message?.startsWith('invalid qr token')) {
    return warning(
      'QR no válido',
      'No es de este negocio o el cliente ya generó uno nuevo. Pídele que abra su tarjeta otra vez.',
    );
  }
  if (message?.startsWith('no active stamp program')) {
    return warning(
      'Sin programa activo',
      'Este negocio no tiene un programa de sellos activo.',
    );
  }
  return warning(
    'No se registró el sello',
    'Revisa tu conexión y vuelve a escanear.',
  );
}

// La conexión se cortó después de enviar: el sello pudo haberse guardado. No se invita a
// reintentar a ciegas, para no dar dos sellos.
export const UNKNOWN_SCAN_MESSAGE: StampMessage = {
  tone: 'warning',
  title: 'No sabemos si se registró',
  detail:
    'Se perdió la conexión. Revisa los sellos en la tarjeta del cliente antes de volver a escanear.',
};

// errorName es el `name` del error de getUserMedia.
export function describeCameraError(
  errorName: string | undefined,
): StampMessage {
  if (errorName === 'NotAllowedError' || errorName === 'SecurityError') {
    return {
      tone: 'warning',
      title: 'Falta el permiso de cámara',
      detail:
        'Permite la cámara para este sitio en los ajustes del navegador y vuelve a intentar.',
    };
  }
  if (errorName === 'NotFoundError') {
    return {
      tone: 'warning',
      title: 'No hay cámara',
      detail: 'Usa un celular o una tablet con cámara para escanear.',
    };
  }
  return {
    tone: 'warning',
    title: 'No se pudo abrir la cámara',
    detail: 'Cierra otras apps que la estén usando y vuelve a intentar.',
  };
}
