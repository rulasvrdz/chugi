import type { StampMessage } from '@/lib/stamp/messages';

const TONE_CLASSES: Record<StampMessage['tone'], string> = {
  success: 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950',
  info: 'border-sky-600 bg-sky-50 dark:bg-sky-950',
  warning: 'border-amber-600 bg-amber-50 dark:bg-amber-950',
};

// Resultado grande y por color, para que el staff lo lea de un vistazo (escáner y canje).
export function ResultCard({ message }: { message: StampMessage }) {
  return (
    <div
      role="status"
      className={`rounded-md border-2 p-4 ${TONE_CLASSES[message.tone]}`}
    >
      <p className="text-xl font-semibold">{message.title}</p>
      <p className="text-sm">{message.detail}</p>
    </div>
  );
}
