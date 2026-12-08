import 'server-only';
import { canAccessPanel } from '@/lib/auth/roles';
import { getPanelContext } from '@/lib/auth/session';

// Negocio del dueño o gerente en sesión, recalculado en cada acción. El business_id nunca
// viene de un formulario; la RLS de la base es la que autoriza de verdad.
export async function getManagedBusiness() {
  const context = await getPanelContext();
  return context?.memberships.find((m) => canAccessPanel(m.role)) ?? null;
}

export type ActionState = { ok: boolean; message: string } | null;

export const GENERIC_ERROR = 'No pudimos guardar el cambio. Intenta de nuevo.';
