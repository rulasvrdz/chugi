'use server';

import { redirect } from 'next/navigation';
import {
  BUSINESS_NOT_FOUND_MESSAGE,
  describeEnrollError,
} from '@/lib/card/errors';
import { parseBusinessParam } from '@/lib/card/join-link';
import { createClient } from '@/lib/supabase/server';

// "Vincular tarjeta" (CHUG-55): el cliente con sesión escanea el QR de alta y se inscribe
// sin repetir el registro. get_my_card crea la inscripción si falta (idempotente) y la base
// valida que el negocio exista y esté activo. No se registra el id leído.
export async function linkCard(raw: string): Promise<{ error: string }> {
  const businessId = parseBusinessParam(raw);
  if (!businessId) return { error: BUSINESS_NOT_FOUND_MESSAGE };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { error } = await supabase.rpc('get_my_card', {
    p_business_id: businessId,
  });
  if (error) return { error: describeEnrollError(error.message) };

  redirect(`/tarjeta?negocio=${encodeURIComponent(businessId)}`);
}

// El mismo alta, confirmada con el botón de /registro?negocio=… por un cliente con sesión.
export async function addCard(
  _previous: { error: string } | null,
  formData: FormData,
): Promise<{ error: string }> {
  return linkCard(String(formData.get('negocio') ?? ''));
}
