'use client';

import { useActionState, useState } from 'react';
import {
  normalizeCode,
  UNKNOWN_CONFIRM_MESSAGE,
} from '@/lib/redemption/confirm';
import type { StampMessage } from '@/lib/stamp/messages';
import { confirmRedemption } from './redeem-actions';
import { ResultCard } from './result-card';

export function RedeemForm() {
  const [text, setText] = useState('');
  const code = normalizeCode(text);

  const [message, submit, pending] = useActionState<StampMessage | null>(
    async () => {
      if (!code) return null;
      try {
        const result = await confirmRedemption(code);
        if (result.tone === 'success') setText('');
        return result;
      } catch {
        return UNKNOWN_CONFIRM_MESSAGE;
      }
    },
    null,
  );

  return (
    <form action={submit} className="flex w-full max-w-sm flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Código de 6 dígitos del cliente
        <input
          value={text}
          onChange={(e) =>
            setText(e.target.value.replace(/\D/g, '').slice(0, 6))
          }
          inputMode="numeric"
          autoComplete="off"
          placeholder="000000"
          className="rounded-md border border-zinc-300 bg-transparent px-3 py-3 text-center font-mono text-2xl tracking-[0.4em] dark:border-zinc-700"
        />
      </label>
      {/* Deshabilitado mientras envía: un doble toque mostraría "no válido" sobre un
          canje que sí se hizo. */}
      <button
        type="submit"
        disabled={pending || !code}
        className="rounded-md bg-zinc-900 px-4 py-4 text-base font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {pending ? 'Confirmando…' : 'Confirmar canje'}
      </button>
      {message && !pending ? <ResultCard message={message} /> : null}
    </form>
  );
}
