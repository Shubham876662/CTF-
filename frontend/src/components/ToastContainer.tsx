import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAutoCTF } from '../store/AutoCTFContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useAutoCTF();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((t) => {
        const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
        const style =
          t.type === 'success'
            ? 'border-emerald-200 dark:border-emerald-500/30 bg-surface text-emerald-800 dark:text-emerald-300'
            : t.type === 'error'
            ? 'border-rose-200 dark:border-rose-500/30 bg-surface text-rose-800 dark:text-rose-300'
            : 'border-indigo-200 dark:border-indigo-500/30 bg-surface text-ink';
        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 shadow-elevated text-sm ${style}`}
          >
            <Icon className="h-4 w-4 shrink-0 mt-0.5" />
            <span className="flex-1 leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
