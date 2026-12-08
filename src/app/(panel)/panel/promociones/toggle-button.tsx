'use client';

import { useActionState } from 'react';
import type { ActionState } from '@/lib/panel/access';
import { setPromotionActive } from './actions';

export function PromotionToggleButton({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  const [state, submit, pending] = useActionState<ActionState, FormData>(
    setPromotionActive,
    null,
  );

  return (
    <form action={submit} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? 'false' : 'true'} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-zinc-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-zinc-700"
      >
        {pending ? 'Guardando…' : active ? 'Pausar' : 'Reactivar'}
      </button>
      {state && !state.ok && !pending ? (
        <span role="status" className="text-sm text-red-700 dark:text-red-400">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
