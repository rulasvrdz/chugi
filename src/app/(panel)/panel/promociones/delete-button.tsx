'use client';

import { useActionState, useState } from 'react';
import type { ActionState } from '@/lib/panel/access';
import { deletePromotion } from './actions';

// Confirmación en dos pasos dentro de la propia UI: "Eliminar" → "¿Eliminar? Sí / No".
export function PromotionDeleteButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, submit, pending] = useActionState<ActionState, FormData>(
    deletePromotion,
    null,
  );

  if (!confirming) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="rounded-md border border-red-300 px-3 py-1 text-sm text-red-700 dark:border-red-800 dark:text-red-400"
        >
          Eliminar
        </button>
        {state && !state.ok && !pending ? (
          <span
            role="status"
            className="text-sm text-red-700 dark:text-red-400"
          >
            {state.message}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <form action={submit} className="flex items-center gap-2 text-sm">
      <input type="hidden" name="id" value={id} />
      <span>¿Eliminar?</span>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-red-700 px-3 py-1 text-white disabled:opacity-50"
      >
        {pending ? 'Eliminando…' : 'Sí'}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirming(false)}
        className="rounded-md border border-zinc-300 px-3 py-1 disabled:opacity-50 dark:border-zinc-700"
      >
        No
      </button>
    </form>
  );
}
