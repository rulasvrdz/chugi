import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { toAccountKind, type AccountKind } from './login-schema';

// Tipo de cuenta de un correo, para el primer paso del login. login_account_kind solo la
// ejecuta service_role: auth.users no se expone a la API pública. null si la base falla.
// No registra el correo.
export async function getAccountKind(
  email: string,
): Promise<AccountKind | null> {
  const { data, error } = await createAdminClient().rpc('login_account_kind', {
    p_email: email,
  });
  if (error) return null;
  return toAccountKind(data);
}
