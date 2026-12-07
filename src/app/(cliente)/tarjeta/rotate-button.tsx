'use client';

import { useActionState, useState } from 'react';
import { rotateQr, type RotateState } from './actions';

// Confirmación en la propia página (sin window.confirm): revocar el QR es una acción que el
// cliente no debe disparar por accidente, porque el anterior deja de funcionar al instante.
export function RotateButton({ enrollmentId }: { enrollmentId: string }) {
  const [state, action, pending] = useActionState<RotateState, FormData>(
    rotateQr,
    { status: 'idle' },
  );
  const [confirming, setConfirming] = useState(false);
  const done = state.status === 'done';

  return (
    <section className="flex flex-col gap-2 text-sm">
      {done ? (
        <p role="status" className="text-emerald-700 dark:text-emerald-300">
          Listo: tu QR nuevo ya está arriba. El anterior dejó de funcionar.
        </p>
      ) : null}
      {state.status === 'error' ? (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {state.message}
        </p>
      ) : null}

      {done ? null : confirming ? (
        <form action={action} className="flex flex-col gap-2">
          <input type="hidden" name="enrollmentId" value={enrollmentId} />
          <p className="text-zinc-600 dark:text-zinc-400">
            Si compartiste tu QR, genera uno nuevo. El anterior dejará de
            funcionar.
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-md border border-zinc-300 px-3 py-2 font-medium dark:border-zinc-700"
            >
              {pending ? 'Generando…' : 'Sí, generar uno nuevo'}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="px-3 py-2 text-zinc-600 underline dark:text-zinc-400"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="self-start text-zinc-600 underline dark:text-zinc-400"
        >
          Generar QR nuevo
        </button>
      )}
    </section>
  );
}
