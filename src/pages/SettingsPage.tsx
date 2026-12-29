import { motion } from 'motion/react';
import {
  Check,
  ChevronRight,
  Compass,
  ExternalLink,
  Film,
  FolderKanban,
  Image as ImageIcon,
  LayoutGrid,
  Trash2,
} from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { ASPECT_RATIO_SPECS } from '../data/aspectRatios';
import { AspectRatioIcon } from '../components/ui/AspectRatioIcon';
import { CarouselRail, SPRING_SNAPPY } from '../components/ui/MotionPrimitives';
import { triggerHaptic } from '../utils/haptics';

export function SettingsPage() {
  const {
    platforms,
    projects,
    history,
    defaultFormat,
    setDefaultFormat,
    clearHistory,
  } = usePulma();

  const realProjectCount = projects.filter((p) => !p.isDemo).length;

  return (
    <div className="mx-auto max-w-3xl space-y-7 px-4 pt-5 pb-12 md:px-8 md:pt-8">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#F6F6F4] md:text-3xl">
          Definições
        </h1>
        <p className="mt-1 text-sm text-[#A4A7AD]">
          Ajusta o formato inicial e gere a tua biblioteca.
        </p>
      </header>

      {/* 1. Studio Format Preference — Swipeable rail on mobile, 3-col grid on desktop */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#F6F6F4]">
              <LayoutGrid className="h-4 w-4 text-[#A4A7AD]" />
              <span>Formato inicial</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#A4A7AD]">
              O tamanho seleccionado sempre que abres o Criar.
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#A4A7AD] md:hidden">Desliza</span>
        </div>

        {/* Mobile horizontal snap cards */}
        <div className="md:hidden">
          <CarouselRail ariaLabel="Escolher formato inicial" itemCount={ASPECT_RATIO_SPECS.length}>
            {ASPECT_RATIO_SPECS.map((opt) => {
              const active = defaultFormat === opt.value;
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => {
                    triggerHaptic('light');
                    setDefaultFormat(opt.value);
                  }}
                  className={`flex w-[156px] shrink-0 snap-start flex-col rounded-2xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#FF681C]/70 bg-[#24272C]'
                      : 'border-[#303238] bg-[#151619]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#F6F6F4]">
                      <AspectRatioIcon ratio={opt.value} className="h-4 w-4" />
                    </div>
                    {active && <Check className="h-4 w-4 text-[#FF681C]" />}
                  </div>
                  <span className="mt-2.5 pulma-mono text-xs font-extrabold text-[#F6F6F4]">
                    {opt.label}
                  </span>
                  <p className="mt-0.5 truncate text-[11px] font-semibold text-[#F6F6F4]/90">
                    {opt.shortUsePtMz}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-[#A4A7AD]">
                    {opt.socialContextPtMz}
                  </p>
                </motion.button>
              );
            })}
          </CarouselRail>
        </div>

        {/* Desktop 3-column grid */}
        <div className="hidden grid-cols-3 gap-2.5 md:grid">
          {ASPECT_RATIO_SPECS.map((opt) => {
            const active = defaultFormat === opt.value;
            return (
              <motion.button
                key={opt.value}
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                onClick={() => {
                  triggerHaptic('light');
                  setDefaultFormat(opt.value);
                }}
                className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-[#FF681C]/70 bg-[#24272C]'
                    : 'border-[#303238] bg-[#151619] hover:border-[#474A52]'
                }`}
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#F6F6F4]">
                  <AspectRatioIcon ratio={opt.value} className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="pulma-mono text-xs font-extrabold text-[#F6F6F4]">
                      {opt.label}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#FF681C]" />}
                  </div>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#F6F6F4]/90">
                    {opt.shortUsePtMz}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-[#A4A7AD]">
                    {opt.socialContextPtMz}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* 2. Official External Destinations — Grouped List Menu */}
      <section className="space-y-2.5">
        <div className="px-1">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#F6F6F4]">
            <Compass className="h-4 w-4 text-[#A4A7AD]" />
            <span>Onde criar imagens e vídeos</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#A4A7AD]">
            A PULMA escolhe automaticamente a melhor opção para cada pedido.
          </p>
        </div>

        <div className="overflow-hidden rounded-3xl border border-[#303238] bg-[#151619] divide-y divide-[#303238]/60">
          {platforms.map((platform) => {
            const isVideo = platform.category === 'video';
            const Icon = isVideo ? Film : ImageIcon;
            return (
              <a
                key={platform.id}
                href={platform.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => triggerHaptic('light')}
                className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#1C1E22] tap-press"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-extrabold text-[#F6F6F4]">{platform.name}</h3>
                    <span className="text-[11px] font-medium text-[#A4A7AD]">
                      · {isVideo ? 'Vídeo' : 'Imagem'}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[#A4A7AD]">
                    {platform.notes}
                  </p>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-[#A4A7AD]" />
              </a>
            );
          })}
        </div>
      </section>

      {/* 3. Library & Activity — Grouped Menu Row */}
      <section className="space-y-2.5">
        <div className="px-1">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#F6F6F4]">
            <FolderKanban className="h-4 w-4 text-[#A4A7AD]" />
            <span>A tua biblioteca</span>
          </h2>
        </div>

        <div className="overflow-hidden rounded-3xl border border-[#303238] bg-[#151619] divide-y divide-[#303238]/60">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-sm font-bold text-[#F6F6F4]">Resumo guardado</p>
              <p className="mt-0.5 text-xs text-[#A4A7AD] tabular-nums">
                {realProjectCount} projecto(s) · {history.length} item(ns) no histórico
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-[#303238]" aria-hidden="true" />
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                void clearHistory();
              }}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#1C1E22] tap-press"
            >
              <span className="inline-flex items-center gap-2.5 text-sm font-bold text-red-400">
                <Trash2 className="h-4 w-4" />
                <span>Limpar histórico</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#A4A7AD]" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
