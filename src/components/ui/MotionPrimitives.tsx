import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.7,
};

export const SPRING_SMOOTH = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
  mass: 0.85,
};

export const SPRING_SHEET = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 36,
  mass: 0.8,
};

export const EASE_SETTLE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface CarouselRailProps {
  children: ReactNode;
  className?: string;
  itemCount?: number;
  showDots?: boolean;
  ariaLabel?: string;
}

/**
 * Swipe-native horizontal card rail with snap physics,
 * optional live progress dots, and desktop arrow controls.
 */
export function CarouselRail({
  children,
  className = '',
  itemCount = 0,
  showDots = false,
  ariaLabel = 'Carrossel de cartões',
}: CarouselRailProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [activeDot, setActiveDot] = useState(0);

  const updateScrollState = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < maxScroll - 8);
    if (showDots && itemCount > 1 && maxScroll > 0) {
      const progress = el.scrollLeft / maxScroll;
      const idx = Math.round(progress * (Math.min(itemCount, 7) - 1));
      setActiveDot(idx);
    }
  };

  useEffect(() => {
    updateScrollState();
    const el = scrollerRef.current;
    if (!el) return;
    const onResize = () => updateScrollState();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [itemCount]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    triggerHaptic('light');
    const step = Math.max(240, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const dotCount = Math.min(itemCount, 7);

  return (
    <div className="group/rail relative">
      <div
        ref={scrollerRef}
        onScroll={updateScrollState}
        role="region"
        aria-label={ariaLabel}
        className={`flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 no-scrollbar scroll-smooth touch-pan-x ${className}`}
      >
        {children}
      </div>

      {/* Desktop quick slide arrows */}
      {canPrev && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => scrollByStep(-1)}
          aria-label="Deslizar para a esquerda"
          className="absolute top-1/2 left-2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#303238] bg-[#0D0E10]/90 text-[#F6F6F4] opacity-0 shadow-xl backdrop-blur-md transition-opacity group-hover/rail:opacity-100 hover:border-[#FF681C]/60 md:flex"
        >
          <ChevronLeft className="h-4 w-4" />
        </motion.button>
      )}
      {canNext && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => scrollByStep(1)}
          aria-label="Deslizar para a direita"
          className="absolute top-1/2 right-2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#303238] bg-[#0D0E10]/90 text-[#F6F6F4] opacity-0 shadow-xl backdrop-blur-md transition-opacity group-hover/rail:opacity-100 hover:border-[#FF681C]/60 md:flex"
        >
          <ChevronRight className="h-4 w-4" />
        </motion.button>
      )}

      {/* Subtle slide position indicators */}
      {showDots && dotCount > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: dotCount }).map((_, idx) => (
            <span
              key={idx}
              className={`h-1 rounded-full transition-all duration-300 ${
                idx === activeDot ? 'w-5 bg-[#FF681C]' : 'w-1.5 bg-[#303238]'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedToggleProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  ariaLabel: string;
  compact?: boolean;
}

/**
 * Tactile segmented control with smooth shared-layout sliding thumb.
 */
export function SegmentedToggle<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  compact = false,
}: SegmentedToggleProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-2xl border border-[#303238] bg-[#151619] p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (!active) {
                triggerHaptic('light');
                onChange(opt.value);
              }
            }}
            className={`relative inline-flex items-center justify-center gap-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
              compact ? 'min-h-[34px] px-2.5 text-[11px]' : 'min-h-[38px] px-3.5 text-xs'
            } ${active ? 'text-[#F6F6F4]' : 'text-[#A4A7AD] hover:text-[#F6F6F4]'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-xl border border-[#474A52]/70 bg-[#24272C]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const CREATION_STAGES_DEFAULT = [
  'A ler a tua ideia…',
  'A escolher o melhor enquadramento…',
  'A preparar luz, estilo e detalhes…',
  'A dar o toque final…',
];

const CREATION_STAGES_MEDIA = [
  'A observar a tua imagem…',
  'A preservar cada detalhe importante…',
  'A compor o cenário e a iluminação…',
  'A dar o toque final…',
];

interface CreationPulseStageProps {
  hasMedia?: boolean;
}

/**
 * Tactile, sensory animated generation stage while PULMA prepares the creation.
 */
export function CreationPulseStage({ hasMedia = false }: CreationPulseStageProps) {
  const stages = hasMedia ? CREATION_STAGES_MEDIA : CREATION_STAGES_DEFAULT;
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    setStageIndex(0);
    const id = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % stages.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [stages.length]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.985 }}
      transition={{ duration: 0.35, ease: EASE_SETTLE }}
      aria-live="polite"
      className="relative overflow-hidden rounded-3xl border border-[#FF681C]/35 bg-[#151619] px-5 py-7 text-center shadow-2xl"
    >
      {/* Subtle warm ember backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          background:
            'radial-gradient(60% 70% at 50% 25%, rgba(255,104,28,0.18) 0%, rgba(255,155,40,0.04) 55%, rgba(21,22,25,0) 80%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        {/* Orbital emblem */}
        <div className="relative flex h-20 w-20 items-center justify-center">
          <div className="pulma-orbit-ring absolute inset-0 rounded-full border border-transparent border-t-[#FF681C] border-r-[#FF9B28]/50" />
          <motion.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.32, 0.58, 0.32] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-2 rounded-full bg-[#FF681C]/20 blur-md"
          />
          <motion.div
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
            className="relative flex h-14 w-14 items-center justify-center rounded-full border border-[#303238] bg-[#0D0E10]"
          >
            <img
              src="/brand/pulma-logo.png"
              alt="PULMA AI"
              className="h-9 w-9 object-contain"
            />
          </motion.div>
        </div>

        {/* Cycling living stage copy */}
        <div className="mt-4 h-6 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.p
              key={stages[stageIndex]}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: EASE_SETTLE }}
              className="text-sm font-extrabold tracking-tight text-[#F6F6F4]"
            >
              {stages[stageIndex]}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Subtle progress beam */}
        <div className="mt-4 h-1 w-44 overflow-hidden rounded-full bg-[#24272C]">
          <div className="pulma-shimmer-bar h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#FF681C] to-[#FF9B28]" />
        </div>
      </div>
    </motion.section>
  );
}
