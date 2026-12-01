import { PRIVACY_NOTICE_VERSION } from '@/lib/auth/register-schema';

export const metadata = { title: 'Aviso de privacidad · Chugi' };

// Borrador del aviso simplificado. El aviso integral y su revisión legal son pendientes de
// Raúl (docs/PLAN.md §6) y deben estar listos antes de abrir el registro a clientes reales.
export default function PrivacidadPage() {
  return (
    <main className="mx-auto flex w-full max-w-prose flex-1 flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        Aviso de privacidad
      </h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Borrador · versión {PRIVACY_NOTICE_VERSION}
      </p>

      <h2 className="text-lg font-semibold">Quién es responsable</h2>
      <p>
        Chugi es responsable de tus datos personales. El restaurante donde sumas
        sellos recibe solo los datos de sus propios clientes.
      </p>

      <h2 className="text-lg font-semibold">Qué datos pedimos</h2>
      <p>
        Tu correo (o tu celular, cuando esté disponible), tu nombre de pila si
        quieres dárnoslo, tu fecha de cumpleaños y las fechas de tus visitas al
        restaurante. No pedimos ni guardamos tu ubicación.
      </p>

      <h2 className="text-lg font-semibold">Para qué los usamos</h2>
      <ul className="list-disc pl-5">
        <li>Sumar tus sellos y entregarte tu premio.</li>
        <li>Darte un regalo en tu cumpleaños.</li>
        <li>
          Evitar fraudes y mostrarle al restaurante estadísticas de sus visitas.
          La edad se muestra solo agrupada por rangos.
        </li>
        <li>
          Enviarte promociones, solo si lo aceptas de forma separada. No se
          envían a menores de 18 años.
        </li>
      </ul>

      <h2 className="text-lg font-semibold">Tus derechos</h2>
      <p>
        Puedes acceder, rectificar, cancelar u oponerte al uso de tus datos
        (derechos ARCO) y retirar tu consentimiento. El correo de contacto se
        publicará aquí antes de abrir el registro al público.
      </p>

      <h2 className="text-lg font-semibold">Cuánto tiempo los guardamos</h2>
      <p>
        Borramos tu cuenta si pasan 12 meses sin visitas, con aviso previo. Solo
        usamos cookies para mantener tu sesión.
      </p>
    </main>
  );
}
