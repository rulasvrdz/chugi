'use server';

import { redirect } from 'next/navigation';
import { getAccountKind } from '@/lib/auth/account-kind';
import {
  loginCodeSchema,
  loginEmailSchema,
  loginSchema,
} from '@/lib/auth/login-schema';
import { sendCode, verifyCode } from '@/lib/auth/otp';
import { parseBusinessParam } from '@/lib/card/join-link';
import { createClient } from '@/lib/supabase/server';

// Login unificado (CHUG-55): primero el correo; después contraseña (dueño, gerente o caja),
// código (cliente registrado) o registro (correo sin cuenta). Revelar el tipo de cuenta en
// este paso es una decisión de Raúl (2026-12-08). Nunca se registra el correo ni el código.
export type LoginState = {
  step: 'email' | 'password' | 'code' | 'register';
  email: string;
  error?: string;
};

const GENERIC_ERROR = 'No pudimos continuar. Intenta de nuevo.';
const SEND_ERROR =
  'No pudimos enviar el código. Espera un minuto e intenta de nuevo.';

// Con el QR de alta, el login termina en la tarjeta de ese negocio (la inscribe si falta).
function cardPath(negocio: string | null): string {
  return negocio
    ? `/tarjeta?negocio=${encodeURIComponent(negocio)}`
    : '/tarjeta';
}

export async function identify(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginEmailSchema.safeParse({ email: formData.get('email') });
  if (!parsed.success) {
    return { step: 'email', email: '', error: 'Escribe un correo válido.' };
  }
  const { email } = parsed.data;

  const kind = await getAccountKind(email);
  if (!kind) return { step: 'email', email, error: GENERIC_ERROR };
  if (kind === 'staff') return { step: 'password', email };

  // Cliente registrado: código sin crear cuenta. Sin cuenta: el mismo código crea la cuenta
  // y el paso siguiente pide los datos del registro.
  const sent = await sendCode(email, { createUser: kind === 'none' });
  if (!sent.ok) return { step: 'email', email, error: SEND_ERROR };
  return { step: kind === 'customer' ? 'code' : 'register', email };
}

// Dueño, gerente o caja. El error no distingue correo de contraseña.
export async function passwordSignIn(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get('email') ?? '');
  const parsed = loginSchema.safeParse({
    email,
    password: formData.get('password'),
  });
  const failed: LoginState = {
    step: 'password',
    email,
    error: 'Correo o contraseña incorrectos.',
  };
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return failed;

  // /panel manda a la caja a /caja si su rol no alcanza.
  redirect('/panel');
}

// Cliente que ya tiene cuenta: solo el código.
export async function verifyLoginCode(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get('email') ?? '');
  const parsed = loginCodeSchema.safeParse({
    email,
    token: String(formData.get('token') ?? '').trim(),
  });
  if (!parsed.success) {
    return { step: 'code', email, error: 'El código es de 6 dígitos.' };
  }

  const session = await verifyCode(parsed.data.email, parsed.data.token);
  if (!session) {
    return { step: 'code', email, error: 'El código es incorrecto o venció.' };
  }

  // Desde el QR de alta, enviar el código es el consentimiento para inscribirse. Si la base
  // lo rechaza (negocio inactivo), /tarjeta manda a /registro, que muestra el motivo.
  const negocio = parseBusinessParam(formData.get('negocio'));
  if (negocio) {
    const supabase = await createClient();
    await supabase.rpc('get_my_card', { p_business_id: negocio });
  }
  redirect(cardPath(negocio));
}
