'use server';

import { z } from 'zod';
import type { StampMessage } from '@/lib/stamp/messages';
import { describeScan, describeScanError } from '@/lib/stamp/scan';
import { createClient } from '@/lib/supabase/server';

const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/);

// Suma un sello al cliente cuyo QR se escaneó. Se llama con la sesión del staff: la base
// valida que sea miembro del negocio de ese QR. El token es un secreto del cliente y no se
// registra en ningún lado.
export async function grantStamp(token: string): Promise<StampMessage> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return describeScanError('invalid qr token');

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('grant_stamp', {
    p_qr_token: parsed.data,
  });
  const row = data?.[0];
  if (error || !row) return describeScanError(error?.message);
  return describeScan(row);
}
