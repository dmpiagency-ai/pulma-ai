import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { usePulma } from '../../context/PulmaContext';
import { SPRING_SNAPPY } from './MotionPrimitives';

export function ToastViewport() {
  const { toasts, dismissToast } = usePulma();

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[90] flex flex-col items-center gap-2 px-4 md:left-auto md:right-6 md:items-end">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon =
            toast.tone === 'success' ? CheckCircle2 : toast.tone === 'warning' ? AlertTriangle : Info;
          const iconColor =
            toast.tone === 'success'
              ? 'text-[#FF9B28]'
              : toast.tone === 'warning'
                ? 'text-amber-400'
                : 'text-[#FF681C]';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94 }}
              transition={SPRING_SNAPPY}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-[#303238] bg-[#1C1E22]/95 p-3.5 shadow-2xl backdrop-blur-lg"
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#F6F6F4]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-[#A4A7AD]">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-lg p-1 text-[#A4A7AD] transition hover:bg-[#24272C] hover:text-[#F6F6F4] tap-press"
                aria-label="Fechar notificação"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
