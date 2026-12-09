'use client';

import { useEffect, useRef, useState } from 'react';
import { parseJoinUrl } from '@/lib/card/join-link';
import { describeCameraError } from '@/lib/stamp/scan';
import { linkCard } from './actions';

type State =
  | { step: 'idle' }
  | { step: 'scanning' }
  | { step: 'sending' }
  | { step: 'error'; title: string; detail?: string };

// qr-scanner responde "Camera not found." para cualquier falla; se le pregunta al navegador
// el motivo real para decirle al cliente qué hacer.
async function cameraErrorName(): Promise<string | undefined> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((track) => track.stop());
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.name : undefined;
  }
}

// Lee el QR de alta del negocio con la cámara y agrega la tarjeta. Si sale bien, la acción
// redirige a la tarjeta nueva.
export function LinkCardScanner() {
  const [state, setState] = useState<State>({ step: 'idle' });
  const [foreignQr, setForeignQr] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanning = state.step === 'scanning';

  useEffect(() => {
    const video = videoRef.current;
    if (!scanning || !video) return;
    let closed = false;
    let stop = () => {};

    async function send(businessId: string) {
      setState({ step: 'sending' });
      try {
        // Si sale bien, el redirect() de la acción lo resuelve el router de Next: navega a la
        // tarjeta y aquí no llega ningún error.
        const result = await linkCard(businessId);
        if (result?.error) setState({ step: 'error', title: result.error });
      } catch {
        setState({
          step: 'error',
          title: 'No pudimos agregar la tarjeta. Intenta de nuevo.',
        });
      }
    }

    async function open(target: HTMLVideoElement) {
      try {
        const { default: QrScanner } = await import('qr-scanner');
        if (closed) return;
        const scanner = new QrScanner(
          target,
          ({ data }) => {
            if (closed) return;
            const businessId = parseJoinUrl(data);
            if (!businessId) return setForeignQr(true);
            closed = true;
            scanner.stop();
            void send(businessId);
          },
          { returnDetailedScanResult: true, highlightScanRegion: true },
        );
        stop = () => scanner.destroy();
        await scanner.start();
      } catch {
        const name = await cameraErrorName();
        if (closed) return;
        const message = describeCameraError(name);
        setState({
          step: 'error',
          title: message.title,
          detail: message.detail,
        });
      }
    }

    void open(video);
    return () => {
      closed = true;
      stop();
    };
  }, [scanning]);

  function startScanning() {
    setForeignQr(false);
    setState({ step: 'scanning' });
  }

  return (
    <section className="flex w-full flex-col gap-3">
      {state.step === 'scanning' ? (
        <>
          <div className="relative overflow-hidden rounded-md bg-black">
            <video ref={videoRef} muted playsInline className="w-full" />
          </div>
          <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
            {foreignQr
              ? 'Ese QR no es el de alta de un negocio. Pide el QR para registrarte.'
              : 'Apunta al QR de alta del negocio.'}
          </p>
          <button
            type="button"
            onClick={() => setState({ step: 'idle' })}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700"
          >
            Cancelar
          </button>
        </>
      ) : null}

      {state.step === 'sending' ? (
        <p role="status" className="text-sm">
          Agregando tu tarjeta…
        </p>
      ) : null}

      {state.step === 'error' ? (
        <div
          role="alert"
          className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          <p className="font-medium">{state.title}</p>
          {state.detail ? <p>{state.detail}</p> : null}
        </div>
      ) : null}

      {state.step === 'idle' || state.step === 'error' ? (
        <button
          type="button"
          onClick={startScanning}
          className="rounded-md bg-zinc-900 px-4 py-3 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Vincular tarjeta
        </button>
      ) : null}
    </section>
  );
}
