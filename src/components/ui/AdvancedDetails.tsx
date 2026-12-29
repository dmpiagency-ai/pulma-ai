import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { EASE_SETTLE } from './MotionPrimitives';
import { triggerHaptic } from '../../utils/haptics';

interface AdvancedDetailsProps {
  title?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export function AdvancedDetails({
  title = 'Mais detalhes',
  children,
  defaultOpen = false,
  className = '',
}: AdvancedDetailsProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`overflow-hidden rounded-2xl border border-[#303238] bg-[#151619] ${className}`}>
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light');
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#1C1E22] tap-press"
      >
        <span className="flex items-center gap-2.5 text-xs font-bold text-[#F6F6F4] sm:text-sm">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#A4A7AD]" />
          <span>{title}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#A4A7AD] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#F6F6F4]' : ''
          }`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE_SETTLE }}
            className="overflow-hidden border-t border-[#303238]/80"
          >
            <div className="px-4 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
