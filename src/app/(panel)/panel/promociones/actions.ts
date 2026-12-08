'use server';

import { revalidatePath } from 'next/cache';
import {
  type ActionState,
  GENERIC_ERROR,
  getManagedBusiness,
} from '@/lib/panel/access';
import {
  promotionFieldsSchema,
  promotionToggleSchema,
  promotionUpdateSchema,
} from '@/lib/panel/promotions';
import { createClient } from '@/lib/supabase/server';

function fieldsFromForm(formData: FormData) {
  return promotionFieldsSchema.safeParse({
    title: formData.get('title'),
    body: formData.get('body') ?? '',
    startsAt: formData.get('startsAt'),
    endsAt: formData.get('endsAt') ?? '',
  });
}

export async function createPromotion(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = fieldsFromForm(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? GENERIC_ERROR,
    };
  }
  const membership = await getManagedBusiness();
  if (!membership) return { ok: false, message: GENERIC_ERROR };

  const supabase = await createClient();
  const { error } = await supabase.from('promotions').insert({
    business_id: membership.business.id,
    title: parsed.data.title,
    body: parsed.data.body,
    starts_at: parsed.data.startsAt,
    ends_at: parsed.data.endsAt,
  });
  if (error) return { ok: false, message: GENERIC_ERROR };

  revalidatePath('/panel/promociones');
  return { ok: true, message: 'Promoción creada.' };
}

export async function updatePromotion(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const id = promotionUpdateSchema.safeParse({ id: formData.get('id') });
  const parsed = fieldsFromForm(formData);
  if (!id.success) return { ok: false, message: GENERIC_ERROR };
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? GENERIC_ERROR,
    };
  }
  const membership = await getManagedBusiness();
  if (!membership) return { ok: false, message: GENERIC_ERROR };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('promotions')
    .update({
      title: parsed.data.title,
      body: parsed.data.body,
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
    })
    .eq('id', id.data.id)
    .eq('business_id', membership.business.id)
    .select('id');
  if (error || !data || data.length === 0) {
    return { ok: false, message: GENERIC_ERROR };
  }

  revalidatePath('/panel/promociones');
  return { ok: true, message: 'Promoción actualizada.' };
}

export async function setPromotionActive(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = promotionToggleSchema.safeParse({
    id: formData.get('id'),
    active: formData.get('active'),
  });
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR };
  const membership = await getManagedBusiness();
  if (!membership) return { ok: false, message: GENERIC_ERROR };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('promotions')
    .update({ active: parsed.data.active })
    .eq('id', parsed.data.id)
    .eq('business_id', membership.business.id)
    .select('id');
  if (error || !data || data.length === 0) {
    return { ok: false, message: GENERIC_ERROR };
  }

  revalidatePath('/panel/promociones');
  return {
    ok: true,
    message: parsed.data.active
      ? 'Promoción reactivada.'
      : 'Promoción pausada.',
  };
}

export async function deletePromotion(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = promotionUpdateSchema.safeParse({ id: formData.get('id') });
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR };
  const membership = await getManagedBusiness();
  if (!membership) return { ok: false, message: GENERIC_ERROR };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('promotions')
    .delete()
    .eq('id', parsed.data.id)
    .eq('business_id', membership.business.id)
    .select('id');
  if (error || !data || data.length === 0) {
    return { ok: false, message: GENERIC_ERROR };
  }

  revalidatePath('/panel/promociones');
  return { ok: true, message: 'Promoción eliminada.' };
}
