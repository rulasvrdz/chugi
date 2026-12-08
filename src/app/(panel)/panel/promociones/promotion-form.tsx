'use client';

import { useActionState } from 'react';
import type { ActionState } from '@/lib/panel/access';
import { createPromotion, updatePromotion } from './actions';

export type PromotionFormValues = {
  id: string;
  title: string;
  body: string;
  startsAt: string;
  endsAt: string;
};

const inputClass =
  'rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700';

// Sin `values` crea; con `values` edita. Las fechas son hora de Ciudad de México.
export function PromotionForm({ values }: { values?: PromotionFormValues }) {
  const [state, submit, pending] = useActionState<ActionState, FormData>(
    values ? updatePromotion : createPromotion,
    null,
  );

  return (
    <form action={submit} className="flex flex-col gap-3">
      {values ? <input type="hidden" name="id" value={values.id} /> : null}
      <label className="flex flex-col gap-1 text-sm">
        Título
        <input
          name="title"
          required
          maxLength={80}
          defaultValue={values?.title}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Descripción (opcional)
        <textarea
          name="body"
          maxLength={280}
          rows={2}
          defaultValue={values?.body}
          className={inputClass}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Inicio (hora de Ciudad de México)
          <input
            type="datetime-local"
            name="startsAt"
            required
            defaultValue={values?.startsAt}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Fin (opcional)
          <input
            type="datetime-local"
            name="endsAt"
            defaultValue={values?.endsAt}
            className={inputClass}
          />
        </label>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {pending
          ? 'Guardando…'
          : values
            ? 'Guardar cambios'
            : 'Crear promoción'}
      </button>
      {state && !pending ? (
        <p
          role="status"
          className={`text-sm ${state.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
