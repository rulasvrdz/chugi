'use server';

import { revalidatePath } from 'next/cache';
import { GENERIC_ERROR, getManagedBusiness } from '@/lib/panel/access';
import { describeStampLimit, stampLimitSchema } from '@/lib/panel/settings';
import { createClient } from '@/lib/supabase/server';

export type StampLimitResult = {
  ok: boolean;
  enabled: boolean;
  message: string;
};

// El negocio sale de la sesión (nunca del formulario); la RLS (`businesses_update_managers`)
// autoriza. Si el update no afecta ninguna fila, es un error.
export async function setOneStampPerDay(
  enabled: boolean,
  previous: boolean,
): Promise<StampLimitResult> {
  const fail = { ok: false, enabled: previous, message: GENERIC_ERROR };
  const parsed = stampLimitSchema.safeParse({ enabled });
  if (!parsed.success) return fail;
  const membership = await getManagedBusiness();
  if (!membership) return fail;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('businesses')
    .update({ one_stamp_per_day: parsed.data.enabled })
    .eq('id', membership.business.id)
    .select('id');
  if (error || !data || data.length === 0) return fail;

  revalidatePath('/panel');
  return {
    ok: true,
    enabled: parsed.data.enabled,
    message: describeStampLimit(parsed.data.enabled),
  };
}
