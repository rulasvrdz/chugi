import { z } from 'zod';

export const stampLimitSchema = z.object({
  enabled: z.boolean(),
});

export function describeStampLimit(enabled: boolean): string {
  return enabled
    ? 'Activado: un sello por cliente al día'
    : 'Desactivado: varios sellos al día';
}
