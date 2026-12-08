'use client';

import { useEffect, useRef, useState } from 'react';
import type { StampMessage } from '@/lib/stamp/messages';
import {
  describeCameraError,
  parseQrPayload,
  UNKNOWN_SCAN_MESSAGE,
} from '@/lib/stamp/scan';
import { grantStamp } from './scan-actions';

type State =
  | { step: 'idle' }
  | { step: 'scanning' }
  | { step: 'sending' }
  | { step: 'done'; message: StampMessage };

const TONE_CLASSES: Record<StampMessage['tone'], string> = {
  success: 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950',
  info: 'border-sky-600 bg-sky-50 dark:bg-sky-950',
  warning: 'border-amber-600 bg-amber-50 dark:bg-amber-950',
};

// qr-scanner responde "Camera not found." para cualquier falla; se le pregunta al navegador
// el motivo real para decirle al staff qué hacer.
async function cameraErrorName(): Promise<string | undefined> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((track) => track.stop());
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.name : undefined;
  }
}

export function Scanner() {
  const [state, setState] = useState<State>({ step: 'idle' });
  const [foreignQr, setForeignQr] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanning = state.step === 'scanning';

  useEffect(() => {
    const video = videoRef.current;
    if (!scanning || !video) return;
    let closed = false;
    let stop = () => {};

    async function send(token: string) {
      setState({ step: 'sending' });
      try {
        setState({ step: 'done', message: await grantStamp(token) });
      } catch {
        setState({ step: 'done', message: UNKNOWN_SCAN_MESSAGE });
      }
    }

    async function open(target: HTMLVideoElement) {
      try {
        const { default: QrScanner } = await import('qr-scanner');
        if (closed) return;
        const scanner = new QrScanner(
          target,
          ({ data }) => {
            // Una lectura = un sello: la cámara lee el mismo QR muchas veces por segundo.
            if (closed) return;
            const token = parseQrPayload(data);
            if (!token) return setForeignQr(true);
            closed = true;
            scanner.stop();
            void send(token);
          },
          { returnDetailedScanResult: true, highlightScanRegion: true },
        );
        stop = () => scanner.destroy();
        await scanner.start();
      } catch {
        const name = await cameraErrorName();
        if (closed) return;
        setState({ step: 'done', message: describeCameraError(name) });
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
    <section className="flex w-full max-w-sm flex-col gap-3">
      {state.step === 'scanning' ? (
        <>
          <div className="relative overflow-hidden rounded-md bg-black">
            <video ref={videoRef} muted playsInline className="w-full" />
          </div>
          <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
            {foreignQr
              ? 'Ese QR no es de Chugi. Apunta al de la tarjeta del cliente.'
              : 'Apunta al QR de la tarjeta del cliente.'}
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
          Registrando sello…
        </p>
      ) : null}

      {state.step === 'done' ? (
        <div
          role="status"
          className={`rounded-md border-2 p-4 ${TONE_CLASSES[state.message.tone]}`}
        >
          <p className="text-xl font-semibold">{state.message.title}</p>
          <p className="text-sm">{state.message.detail}</p>
        </div>
      ) : null}

      {state.step === 'idle' || state.step === 'done' ? (
        <button
          type="button"
          onClick={startScanning}
          className="rounded-md bg-zinc-900 px-4 py-4 text-base font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          {state.step === 'done' ? 'Escanear siguiente' : 'Escanear'}
        </button>
      ) : null}
    </section>
  );
}
