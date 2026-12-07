'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  GENERIC_REDEMPTION_ERROR,
  describeRedemptionError,
} from '@/lib/card/errors';
import { createClient } from '@/lib/supabase/server';

const idSchema = z.uuid();

export type RedeemState =
  | { status: 'idle' }
  | { status: 'ready'; code: string; expiresAt: string }
  | { status: 'error'; message: string };

// Pide el código de canje. La base valida que la inscripción sea del cliente, que haya
// sellos suficientes y que exista un programa activo. El código solo se devuelve aquí: la
// base guarda su hash, así que no se puede volver a consultar. No se registra el código.
export async function requestRedemption(
  _previous: RedeemState,
  formData: FormData,
): Promise<RedeemState> {
  const enrollmentId = idSchema.safeParse(formData.get('enrollmentId'));
  if (!enrollmentId.success) {
    return { status: 'error', message: GENERIC_REDEMPTION_ERROR };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('request_redemption', {
    p_enrollment_id: enrollmentId.data,
  });
  const row = data?.[0];
  if (error || !row) {
    return {
      status: 'error',
      message: describeRedemptionError(error?.message),
    };
  }
  return { status: 'ready', code: row.out_code, expiresAt: row.out_expires_at };
}

export type RotateState =
  | { status: 'idle' }
  | { status: 'done' }
  | { status: 'error'; message: string };

// Revoca el QR anterior y genera uno nuevo. El token nuevo no se devuelve al cliente: la
// página lo vuelve a leer con get_my_card al refrescarse.
export async function rotateQr(
  _previous: RotateState,
  formData: FormData,
): Promise<RotateState> {
  const enrollmentId = idSchema.safeParse(formData.get('enrollmentId'));
  if (!enrollmentId.success) {
    return { status: 'error', message: 'No pudimos generar tu QR nuevo.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('rotate_qr_token', {
    p_enrollment_id: enrollmentId.data,
  });
  if (error) {
    return { status: 'error', message: 'No pudimos generar tu QR nuevo.' };
  }

  revalidatePath('/tarjeta');
  return { status: 'done' };
}
