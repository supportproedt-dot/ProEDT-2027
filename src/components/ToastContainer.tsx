import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print">
      {toasts.map((t) => {
        const cls =
          t.tone === 'success'
            ? 'border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
            : t.tone === 'warning'
              ? 'border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
              : t.tone === 'error'
                ? 'border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100';
        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'warning' || t.tone === 'error'
              ? AlertTriangle
              : Info;
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 bg-white dark:bg-[#131B24] border rounded-lg shadow-lg text-sm ${cls}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1 min-w-0">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Fermer"
              className="opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
