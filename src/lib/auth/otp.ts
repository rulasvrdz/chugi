import 'server-only';
import { createClient } from '@/lib/supabase/server';

// Único lugar que sabe por dónde viaja el código de registro del cliente. Hoy es el correo
// (desarrollo, SMTP de Supabase); el celular con números de prueba y WhatsApp llegan antes
// de campo. Cambiar de canal es cambiar AUTH_OTP_CHANNEL y este archivo, no las pantallas.
type Channel = 'email' | 'phone-test' | 'whatsapp';

function getChannel(): Channel {
  const channel = process.env.AUTH_OTP_CHANNEL || 'email';
  if (channel === 'email') return 'email';
  // Se rechaza de forma explícita: mejor un error claro que mandar el código por otra vía.
  throw new Error(`AUTH_OTP_CHANNEL=${channel} todavía no está implementado`);
}

// Pide el código. Con createUser crea la cuenta si el correo es nuevo (el trigger
// handle_new_user crea el perfil); sin él, solo entra a una cuenta que ya existe (login del
// cliente), sin dejar usuarios huérfanos. No registra el correo ni el código.
export async function sendCode(
  email: string,
  { createUser }: { createUser: boolean },
): Promise<{ ok: boolean }> {
  getChannel();
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: createUser },
  });
  return { ok: !error };
}

// Verifica el código y deja la sesión en las cookies. Devuelve el id del usuario.
export async function verifyCode(
  email: string,
  token: string,
): Promise<{ userId: string } | null> {
  getChannel();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: 'email',
  });
  if (error || !data.user) return null;
  return { userId: data.user.id };
}
