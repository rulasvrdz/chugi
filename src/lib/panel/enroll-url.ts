// Arma el link del QR de alta del negocio: https://<host>/registro?negocio=<businessId>.
// El host sale de los encabezados de la petición (detrás de Vercel llega en x-forwarded-host).
// Solo se aceptan hosts con forma de dominio o IP con puerto opcional, para no reflejar
// basura de un encabezado manipulado.
const HOST_PATTERN = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;

export type EnrollUrlHeaders = {
  forwardedHost?: string | null;
  host?: string | null;
  forwardedProto?: string | null;
};

function firstValue(value: string | null | undefined): string | null {
  const first = value?.split(',')[0]?.trim();
  return first ? first : null;
}

export function buildEnrollUrl(
  headers: EnrollUrlHeaders,
  businessId: string,
): string | null {
  const host = firstValue(headers.forwardedHost) ?? firstValue(headers.host);
  if (!host || !HOST_PATTERN.test(host)) return null;

  const proto = firstValue(headers.forwardedProto)?.toLowerCase();
  const scheme = proto === 'http' ? 'http' : 'https';

  return `${scheme}://${host}/registro?negocio=${encodeURIComponent(businessId)}`;
}
