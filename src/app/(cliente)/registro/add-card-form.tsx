'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { addCard } from '@/app/(cliente)/perfil/actions';

// Cliente con sesión que escaneó el QR de alta con la cámara del celular: confirma con un
// botón antes de inscribirse (abrir un enlace no es consentimiento).
export function AddCardForm({ negocio }: { negocio: string }) {
  const [state, action, pending] = useActionState(addCard, null);
  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Agregar tarjeta</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Se agregará la tarjeta de este negocio a tu cuenta. El negocio verá tu
        nombre, tu celular y tus visitas.
      </p>
      {state?.error ? (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {state.error}
        </p>
      ) : null}
      <input type="hidden" name="negocio" value={negocio} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-zinc-900 px-3 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        {pending ? 'Agregando…' : 'Agregar tarjeta'}
      </button>
      <Link href="/perfil" className="text-sm underline underline-offset-4">
        Ahora no
      </Link>
    </form>
  );
}
