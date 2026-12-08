import 'server-only';
import QRCode from 'qrcode';
import { headers } from 'next/headers';
import { buildEnrollUrl } from '@/lib/panel/enroll-url';

// Link de alta del negocio y su QR en SVG, dibujado en el servidor. El id del negocio es un
// uuid público, no un secreto.
export async function getEnrollQr(businessId: string) {
  const h = await headers();
  const url = buildEnrollUrl(
    {
      forwardedHost: h.get('x-forwarded-host'),
      host: h.get('host'),
      forwardedProto: h.get('x-forwarded-proto'),
    },
    businessId,
  );
  if (!url) return null;
  const svg = await QRCode.toString(url, {
    type: 'svg',
    margin: 2,
    errorCorrectionLevel: 'M',
  });
  return { url, src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` };
}
