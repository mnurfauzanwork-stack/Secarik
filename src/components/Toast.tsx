import { Check, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'neutral' | 'error';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.tone === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 px-4 w-full max-w-sm pointer-events-none"
    >
      <div
        className={`pointer-events-auto flex items-center gap-3 rounded-xl px-4 py-3 text-sm shadow-lg border animate-soft-fade ${
          isError
            ? 'bg-[#3b151a] text-[#fff6f6] border-[#6b2630]'
            : 'bg-[#23201c] text-[#fffdf8] border-[#3d372f]'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-[#f2a6b0]" aria-hidden="true" />
        ) : (
          <Check className="h-4 w-4 shrink-0 text-[#b7d4be]" aria-hidden="true" />
        )}
        <span className="flex-1 leading-snug">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="p-1 text-white/70 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
