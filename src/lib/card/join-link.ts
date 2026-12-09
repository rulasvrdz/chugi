import { z } from 'zod';

const businessId = z.uuid();

// El QR de alta del negocio lleva su id en ?negocio=<uuid>. Es un dato público (no un
// secreto): la base decide si el negocio existe y está activo (get_my_card). Aquí solo se
// descarta lo que no tiene forma de uuid, para no mandarle basura a la base.
// searchParams puede traer string, string[] o undefined (parámetro repetido).
export function parseBusinessParam(raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = businessId.safeParse(value);
  return parsed.success ? parsed.data : null;
}

// Lo que lee la cámara en "Vincular tarjeta": el QR de alta, https://<host>/registro?negocio=<uuid>.
// Solo se toma el id del negocio; la URL leída nunca se abre ni se sigue.
export function parseJoinUrl(text: string): string | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.pathname !== '/registro') return null;
  return parseBusinessParam(url.searchParams.get('negocio'));
}
