import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

interface ToastProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastProps) {
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
          const accent =
            t.type === 'success'
              ? 'text-emerald-500 border-emerald-500/30'
              : t.type === 'error'
              ? 'text-rose-500 border-rose-500/30'
              : 'text-violet-500 border-violet-500/30';
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 30, scale: 0.94 }}
              className={`glass-elevated pointer-events-auto flex items-start gap-3 rounded-2xl p-4 border-l-4 ${accent}`}
            >
              <Icon className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{t.title}</p>
                {t.message && <p className="text-xs text-[var(--text-muted)] mt-0.5">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="p-1 rounded-lg hover:bg-[var(--surface-subtle)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
