'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import {
  completeRegistration,
  requestCode,
  type RegistroState,
} from './actions';

const input =
  'rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700';
const button =
  'rounded-md bg-zinc-900 px-3 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300';

function ErrorMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
    >
      {message}
    </p>
  );
}

// Menor de 18 según la fecha capturada. Solo adelanta la casilla del tutor en pantalla: la
// validación real está en el servidor y en la base.
function looksMinor(birthdate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) return false;
  const today = new Date();
  const cutoff = new Date(
    Date.UTC(
      today.getUTCFullYear() - 18,
      today.getUTCMonth(),
      today.getUTCDate(),
    ),
  );
  return birthdate > cutoff.toISOString().slice(0, 10);
}

// El id del negocio viaja en un campo oculto en los dos pasos; es público (no un secreto) y
// el servidor lo vuelve a validar.
export function RegistroForm({ negocio }: { negocio: string | null }) {
  const initial: RegistroState = { step: 'email', email: '' };
  const [emailState, emailAction, emailPending] = useActionState(
    requestCode,
    initial,
  );
  const [codeState, codeAction, codePending] = useActionState(
    completeRegistration,
    emailState,
  );
  const [birthdate, setBirthdate] = useState('');
  const minor = looksMinor(birthdate);

  // El paso 2 arranca cuando el servidor confirma que mandó el código.
  const inCodeStep = emailState.step === 'code';
  const email = emailState.email;

  if (!inCodeStep) {
    return (
      <form
        action={emailAction}
        className="flex w-full max-w-sm flex-col gap-4"
      >
        <h1 className="text-2xl font-semibold tracking-tight">
          Crea tu tarjeta
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Te mandamos un código a tu correo. Sin contraseñas.
        </p>
        <ErrorMessage message={emailState.error} />
        {negocio ? (
          <input type="hidden" name="negocio" value={negocio} />
        ) : null}
        <label className="flex flex-col gap-1 text-sm">
          Correo
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            className={input}
          />
        </label>
        <button type="submit" disabled={emailPending} className={button}>
          {emailPending ? 'Enviando…' : 'Enviar código'}
        </button>
      </form>
    );
  }

  return (
    <form action={codeAction} className="flex w-full max-w-sm flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        Escribe tu código
      </h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Lo mandamos a {email}. Revisa también el correo no deseado.
      </p>
      <ErrorMessage message={codeState.error} />
      <input type="hidden" name="email" value={email} />
      {negocio ? <input type="hidden" name="negocio" value={negocio} /> : null}

      <label className="flex flex-col gap-1 text-sm">
        Código de 6 dígitos
        <input
          name="token"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          className={input}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Nombre (opcional)
        <input
          name="firstName"
          maxLength={40}
          autoComplete="given-name"
          className={input}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Fecha de cumpleaños
        <input
          name="birthdate"
          type="date"
          autoComplete="bday"
          required
          value={birthdate}
          onChange={(event) => setBirthdate(event.target.value)}
          className={input}
        />
        <span className="text-xs text-zinc-600 dark:text-zinc-400">
          La usamos para tu regalo de cumpleaños. Se captura una sola vez y
          después no se puede cambiar.
        </span>
      </label>

      {minor ? (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="guardianOk" className="mt-1" />
          <span>Soy menor de 18 años y mi tutor autoriza que use Chugi.</span>
        </label>
      ) : null}

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="acceptPrivacy" required className="mt-1" />
        <span>
          Acepto el{' '}
          <Link href="/privacidad" className="underline">
            aviso de privacidad
          </Link>
          .
        </span>
      </label>

      {minor ? null : (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="marketing" className="mt-1" />
          <span>Quiero recibir promociones del negocio (opcional).</span>
        </label>
      )}

      <button type="submit" disabled={codePending} className={button}>
        {codePending ? 'Verificando…' : 'Crear mi tarjeta'}
      </button>
    </form>
  );
}
