'use client';

import { useActionState, useEffect, useState } from 'react';
import { formatRemaining } from '@/lib/card/countdown';
import { requestRedemption, type RedeemState } from './actions';

const button =
  'rounded-md bg-zinc-900 px-3 py-2 font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300';

function spaced(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

export function RedeemPanel({
  enrollmentId,
  ready,
}: {
  enrollmentId: string;
  ready: boolean;
}) {
  const [state, action, pending] = useActionState<RedeemState, FormData>(
    requestRedemption,
    { status: 'idle' },
  );
  // El reloj se guarda en estado y solo se actualiza desde el intervalo, para que el render
  // siga siendo puro.
  const [now, setNow] = useState(() => Date.now());
  const showing = state.status === 'ready';

  useEffect(() => {
    if (!showing) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [showing]);

  const remainingMs = showing ? new Date(state.expiresAt).getTime() - now : 0;
  const expired = showing && remainingMs <= 0;

  return (
    <section className="flex flex-col gap-3">
      {showing && !expired ? (
        <div role="status" className="flex flex-col items-center gap-1">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Dile este código al personal de caja
          </p>
          <p className="text-5xl font-semibold tracking-widest tabular-nums">
            {spaced(state.code)}
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Vence en {formatRemaining(remainingMs)}
          </p>
        </div>
      ) : null}

      {expired ? (
        <p role="status" className="text-center text-sm text-amber-700">
          El código venció. Genera uno nuevo.
        </p>
      ) : null}

      {state.status === 'error' ? (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {state.message}
        </p>
      ) : null}

      <form action={action}>
        <input type="hidden" name="enrollmentId" value={enrollmentId} />
        <button
          type="submit"
          disabled={!ready || pending}
          className={`${button} w-full`}
        >
          {pending
            ? 'Generando…'
            : showing && !expired
              ? 'Generar otro código'
              : 'Canjear mi premio'}
        </button>
      </form>
    </section>
  );
}
