'use client';

import { useState, useTransition } from 'react';
import { setOneStampPerDay } from './settings-actions';

export function StampLimitToggle({ initial }: { initial: boolean }) {
  const [enabled, setEnabled] = useState(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !enabled;
    startTransition(async () => {
      try {
        const result = await setOneStampPerDay(next, enabled);
        setEnabled(result.enabled);
        setMessage({ ok: result.ok, text: result.message });
      } catch {
        setMessage({
          ok: false,
          text: 'No pudimos guardar el cambio. Intenta de nuevo.',
        });
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          disabled={pending}
          onChange={toggle}
          className="size-5"
        />
        Limitar a 1 sello por cliente al día
      </label>
      {message && !pending ? (
        <p
          role="status"
          className={`text-sm ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
