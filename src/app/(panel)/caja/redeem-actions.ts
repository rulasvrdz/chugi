'use server';

import { z } from 'zod';
import { getPanelContext } from '@/lib/auth/session';
import {
  describeConfirm,
  describeConfirmError,
  INVALID_CODE_MESSAGE,
} from '@/lib/redemption/confirm';
import type { StampMessage } from '@/lib/stamp/messages';
import { createClient } from '@/lib/supabase/server';

const codeSchema = z.string().regex(/^[0-9]{6}$/);

// Confirma el premio del código que dictó el cliente. El negocio sale de la sesión del staff
// (nunca del formulario) y la base valida la membresía. El código no se registra.
export async function confirmRedemption(code: string): Promise<StampMessage> {
  const parsed = codeSchema.safeParse(code);
  if (!parsed.success) return INVALID_CODE_MESSAGE;

  const context = await getPanelContext();
  const business = context?.memberships[0]?.business;
  if (!business) return describeConfirmError();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('confirm_redemption_by_code', {
    p_business_id: business.id,
    p_code: parsed.data,
  });
  const row = data?.[0];
  if (error || !row) return describeConfirmError();
  return describeConfirm(row);
}
