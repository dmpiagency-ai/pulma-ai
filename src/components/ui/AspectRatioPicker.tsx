import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, X } from 'lucide-react';
import { ASPECT_RATIO_SPECS, getAspectRatioSpec } from '../../data/aspectRatios';
import type { AspectRatioOption } from '../../types/pulma';
import { AspectRatioIcon } from './AspectRatioIcon';
import { EASE_SETTLE, SPRING_SHEET, SPRING_SNAPPY } from './MotionPrimitives';
import { triggerHaptic } from '../../utils/haptics';

interface AspectRatioPickerProps {
  value: AspectRatioOption;
  onChange: (next: AspectRatioOption) => void;
}

export function AspectRatioPicker({ value, onChange }: AspectRatioPickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const current = getAspectRatioSpec(value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelect = (next: AspectRatioOption) => {
    triggerHaptic('light');
    onChange(next);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        transition={SPRING_SNAPPY}
        aria-label="Escolher proporção"
        aria-expanded={open}
        onClick={() => {
          triggerHaptic('light');
          setOpen((prev) => !prev);
        }}
        className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
          open
            ? 'border-[#FF681C]/60 bg-[#24272C] text-[#F6F6F4]'
            : 'border-[#303238] bg-[#1C1E22] text-[#F6F6F4] hover:border-[#474A52]'
        }`}
      >
        <AspectRatioIcon ratio={current.value} className="h-4 w-4 text-[#A4A7AD]" />
        <span className="pulma-mono text-[11px] font-bold">{current.label}</span>
        <span className="hidden text-[11px] font-medium text-[#A4A7AD] sm:inline">
          {current.shortUsePtMz}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#A4A7AD] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </motion.button>

      {/* Desktop spring popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.18, ease: EASE_SETTLE }}
            role="listbox"
            aria-label="Formatos e proporções"
            className="absolute left-0 z-50 mt-2 hidden w-[290px] overflow-hidden rounded-2xl border border-[#303238] bg-[#151619] p-1.5 shadow-2xl md:block"
          >
            <div className="px-2.5 py-1.5 text-[11px] font-bold text-[#A4A7AD]">
              Formato da imagem ou vídeo
            </div>
            <div className="max-h-[300px] space-y-0.5 overflow-y-auto">
              {ASPECT_RATIO_SPECS.map((spec) => {
                const active = spec.value === value;
                return (
                  <button
                    key={spec.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => handleSelect(spec.value)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors tap-press ${
                      active
                        ? 'bg-[#24272C] text-[#F6F6F4]'
                        : 'text-[#F6F6F4]/90 hover:bg-[#1C1E22]'
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#303238] bg-[#151619] text-[#F6F6F4]">
                      <AspectRatioIcon ratio={spec.value} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="pulma-mono text-xs font-bold text-[#F6F6F4]">
                          {spec.label}
                        </span>
                        <span className="truncate text-[11px] font-semibold text-[#F6F6F4]/90">
                          {spec.shortUsePtMz}
                        </span>
                      </div>
                      <p className="truncate text-[10px] text-[#A4A7AD]">
                        {spec.socialContextPtMz}
                      </p>
                    </div>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#FF681C]" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile native spring bottom sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[80] flex items-end bg-black/70 backdrop-blur-sm md:hidden"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={SPRING_SHEET}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.45 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 70 || info.velocity.y > 400) {
                  setOpen(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              role="listbox"
              aria-label="Formatos e proporções"
              className="w-full rounded-t-3xl border-t border-[#303238] bg-[#151619] px-4 pt-2 pb-6 shadow-2xl safe-bottom"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#303238]" />
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#F6F6F4]">Escolhe o formato</h3>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] tap-press"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid max-h-[55vh] grid-cols-2 gap-2 overflow-y-auto pb-1">
                {ASPECT_RATIO_SPECS.map((spec) => {
                  const active = spec.value === value;
                  return (
                    <button
                      key={spec.value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handleSelect(spec.value)}
                      className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors tap-press ${
                        active
                          ? 'border-[#FF681C]/70 bg-[#24272C]'
                          : 'border-[#303238] bg-[#1C1E22]'
                      }`}
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#151619] text-[#F6F6F4]">
                        <AspectRatioIcon ratio={spec.value} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="pulma-mono text-xs font-extrabold text-[#F6F6F4]">
                            {spec.label}
                          </span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#FF681C]" />}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-[#F6F6F4]/90">
                          {spec.shortUsePtMz}
                        </p>
                        <p className="truncate text-[10px] text-[#A4A7AD]">
                          {spec.socialContextPtMz}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
