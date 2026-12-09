'use client';

import { useActionState } from 'react';
import { ProfileStep } from '@/app/(cliente)/registro/profile-step';
import {
  identify,
  passwordSignIn,
  verifyLoginCode,
  type LoginState,
} from './actions';

const input =
  'rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700';
const button =
  'rounded-md bg-zinc-900 px-3 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300';
const form = 'flex w-full max-w-sm flex-col gap-4';
const heading = 'text-2xl font-semibold tracking-tight';
const hint = 'text-sm text-zinc-600 dark:text-zinc-400';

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

// Volver al paso del correo recarga la página: así se limpia el estado de los tres pasos.
function OtherEmail({ href }: { href: string }) {
  return (
    <button
      type="button"
      onClick={() => window.location.assign(href)}
      className="text-sm underline underline-offset-4"
    >
      Usar otro correo
    </button>
  );
}

// Login unificado (CHUG-55). El servidor decide el paso siguiente según el tipo de cuenta;
// el formulario solo dibuja el paso que le toca. El id del negocio (QR de alta) viaja en un
// campo oculto: es público y el servidor lo vuelve a validar.
export function LoginForm({
  negocio,
  title,
  subtitle,
  resetHref,
}: {
  negocio: string | null;
  title: string;
  subtitle: string;
  resetHref: string;
}) {
  const initial: LoginState = { step: 'email', email: '' };
  const [emailState, emailAction, emailPending] = useActionState(
    identify,
    initial,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    passwordSignIn,
    initial,
  );
  const [codeState, codeAction, codePending] = useActionState(
    verifyLoginCode,
    initial,
  );
  const { step, email } = emailState;
  const negocioField = negocio ? (
    <input type="hidden" name="negocio" value={negocio} />
  ) : null;

  if (step === 'password') {
    return (
      <form action={passwordAction} className={form}>
        <h1 className={heading}>Escribe tu contraseña</h1>
        <p className={hint}>{email}</p>
        <ErrorMessage message={passwordState.error} />
        <input type="hidden" name="email" value={email} />
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        <label className="flex flex-col gap-1 text-sm">
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            autoFocus
            className={input}
          />
        </label>
        <button type="submit" disabled={passwordPending} className={button}>
          {passwordPending ? 'Entrando…' : 'Entrar'}
        </button>
        <OtherEmail href={resetHref} />
      </form>
    );
  }

  if (step === 'code') {
    return (
      <form action={codeAction} className={form}>
        <h1 className={heading}>Escribe tu código</h1>
        <p className={hint}>
          Lo mandamos a {email}. Revisa también el correo no deseado.
        </p>
        <ErrorMessage message={codeState.error} />
        <input type="hidden" name="email" value={email} />
        {negocioField}
        <label className="flex flex-col gap-1 text-sm">
          Código de 6 dígitos
          <input
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            className={input}
          />
        </label>
        <button type="submit" disabled={codePending} className={button}>
          {codePending ? 'Verificando…' : 'Entrar'}
        </button>
        <OtherEmail href={resetHref} />
      </form>
    );
  }

  if (step === 'register') {
    return (
      <div className="flex w-full max-w-sm flex-col gap-4">
        <ProfileStep email={email} negocio={negocio} />
        <OtherEmail href={resetHref} />
      </div>
    );
  }

  return (
    <form action={emailAction} className={form}>
      <h1 className={heading}>{title}</h1>
      <p className={hint}>{subtitle}</p>
      <ErrorMessage message={emailState.error} />
      {negocioField}
      <label className="flex flex-col gap-1 text-sm">
        Correo
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={email}
          className={input}
        />
      </label>
      <button type="submit" disabled={emailPending} className={button}>
        {emailPending ? 'Un momento…' : 'Continuar'}
      </button>
    </form>
  );
}
