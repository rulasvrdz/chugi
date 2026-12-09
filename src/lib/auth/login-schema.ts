import { z } from 'zod';

// Entrada del formulario de login. No se valida el largo mínimo de la contraseña:
// eso lo decide Supabase al crear la cuenta, aquí solo se rechaza lo vacío o absurdo.
export const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Primer paso del login unificado: solo el correo.
export const loginEmailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
});

// Código de 6 dígitos del cliente que ya tiene cuenta.
export const loginCodeSchema = z.object({
  email: z.email().max(254),
  token: z.string().regex(/^[0-9]{6}$/),
});

// Qué pide el login después del correo: contraseña (dueño, gerente o caja), código (cliente
// registrado) o el registro completo (correo sin cuenta o registro a medias).
export type AccountKind = 'staff' | 'customer' | 'none';

// La base solo devuelve estos tres valores; cualquier otra cosa se trata como "sin cuenta".
export function toAccountKind(value: unknown): AccountKind {
  return value === 'staff' || value === 'customer' ? value : 'none';
}
