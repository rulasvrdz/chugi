'use server';

import { redirect } from 'next/navigation';
import { verifyCode } from '@/lib/auth/otp';
import { describeEnrollError } from '@/lib/card/errors';
import { parseBusinessParam } from '@/lib/card/join-link';
import {
  PRIVACY_NOTICE_VERSION,
  parseRegistration,
} from '@/lib/auth/register-schema';
import { createClient } from '@/lib/supabase/server';

export type RegistroState = {
  email: string;
  error?: string;
};

const GENERIC_ERROR = 'No pudimos completar el registro. Intenta de nuevo.';

// Paso de registro del login unificado (CHUG-55): el código ya se mandó desde login/actions.ts.
// Verifica el código y guarda lo que el cliente aceptó y capturó. Las reglas que importan
// (cumpleaños inmutable, sin marketing para menores) las hace cumplir la base.
export async function completeRegistration(
  _previous: RegistroState,
  formData: FormData,
): Promise<RegistroState> {
  const email = String(formData.get('email') ?? '');
  const parsed = parseRegistration({
    email,
    token: String(formData.get('token') ?? '').trim(),
    birthdate: String(formData.get('birthdate') ?? ''),
    firstName: String(formData.get('firstName') ?? ''),
    acceptPrivacy: formData.get('acceptPrivacy') === 'on',
    marketing: formData.get('marketing') === 'on',
    guardianOk: formData.get('guardianOk') === 'on',
  });
  if (!parsed.ok) return { email, error: parsed.message };
  const data = parsed.data;

  const supabase = await createClient();

  // Si el código ya se usó en un intento anterior y la sesión sigue abierta, se continúa.
  let userId = (await verifyCode(data.email, data.token))?.userId;
  if (!userId) {
    const { data: current } = await supabase.auth.getUser();
    if (current.user?.email === data.email) userId = current.user.id;
  }
  if (!userId) {
    return { email, error: 'El código es incorrecto o venció.' };
  }

  // Quien ya aceptó el aviso no vuelve a capturar nada (el cumpleaños no se puede cambiar).
  const { data: profile } = await supabase
    .from('profiles')
    .select('privacy_accepted_at')
    .eq('id', userId)
    .maybeSingle();
  if (!profile?.privacy_accepted_at) {
    const { error } = await supabase
      .from('profiles')
      .update({
        first_name: data.firstName,
        birthdate: data.birthdate,
        marketing_opt_in: data.marketing,
        privacy_notice_version: PRIVACY_NOTICE_VERSION,
        privacy_accepted_at: new Date().toISOString(),
      })
      .eq('id', userId);
    if (error) return { email, error: GENERIC_ERROR };
  }

  // Inscripción: el QR de alta del negocio trae su id. get_my_card crea la inscripción si no
  // existe (idempotente) y la base valida que el negocio exista y esté activo. Si falla aquí,
  // el cliente puede reintentar con el mismo formulario: el perfil ya quedó guardado y la
  // sesión sigue abierta (ver "Si el código ya se usó", arriba).
  const businessId = parseBusinessParam(formData.get('negocio'));
  if (businessId) {
    const { error } = await supabase.rpc('get_my_card', {
      p_business_id: businessId,
    });
    if (error) {
      return { email, error: describeEnrollError(error.message) };
    }
  }

  // Sin negocio (registro desde /login), /tarjeta lo manda al perfil para vincular una.
  redirect(
    businessId
      ? `/tarjeta?negocio=${encodeURIComponent(businessId)}`
      : '/tarjeta',
  );
}
