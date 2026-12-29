import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Layers,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_SHORTCUTS,
  SHORTCUT_COMBINATION_PRESETS,
  SHORTCUT_PACK_CATEGORIES,
} from '../data/shortcutPacks/presetsAndIndex';
import type {
  ShortcutDefinition,
  ShortcutPackCategoryId,
} from '../schemas/shortcutPackSchema';
import { usePulma } from '../context/PulmaContext';
import { StudioImage } from '../components/ui/StudioImage';
import { ShortcutDetailModal } from '../components/modals/ShortcutDetailModal';
import {
  CarouselRail,
  EASE_SETTLE,
  SPRING_SNAPPY,
  SegmentedToggle,
} from '../components/ui/MotionPrimitives';
import { triggerHaptic } from '../utils/haptics';

type ExploreLayoutMode = 'grouped' | 'grid' | 'list';

export function ExplorePage() {
  const navigate = useNavigate();
  const { recordHistoryEvent, notify } = usePulma();
  const [selectedPackId, setSelectedPackId] = useState<ShortcutPackCategoryId | 'all'>('all');
  const [layoutMode, setLayoutMode] = useState<ExploreLayoutMode>('grouped');
  const [query, setQuery] = useState('');
  const [selectedShortcut, setSelectedShortcut] = useState<ShortcutDefinition | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const hasQuery = query.trim().length > 0;
  const effectiveMode: ExploreLayoutMode =
    selectedPackId !== 'all' || hasQuery
      ? layoutMode === 'grouped'
        ? 'grid'
        : layoutMode
      : layoutMode;

  const filteredShortcuts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_SHORTCUTS.filter((sc) => {
      if (selectedPackId !== 'all' && sc.packId !== selectedPackId) return false;
      if (!q) return true;
      return (
        sc.displayNamePtMz.toLowerCase().includes(q) ||
        sc.shortDescriptionPtMz.toLowerCase().includes(q) ||
        sc.command.toLowerCase().includes(q) ||
        sc.aliases.some((a) => a.toLowerCase().includes(q)) ||
        sc.practicalExamplePtMz.toLowerCase().includes(q)
      );
    });
  }, [selectedPackId, query]);

  const groupedPacks = useMemo(() => {
    return SHORTCUT_PACK_CATEGORIES.map((pack) => ({
      pack,
      items: ALL_SHORTCUTS.filter((sc) => sc.packId === pack.id),
    })).filter((g) => g.items.length > 0);
  }, []);

  const handleCopyTemplate = async (sc: ShortcutDefinition) => {
    triggerHaptic('success');
    await navigator.clipboard.writeText(sc.promptExample);
    setCopiedId(sc.id);
    notify('Copiado', 'Pronto a usar na tua ferramenta de criação.', 'success');
    void recordHistoryEvent({
      actionType: 'shortcut_template_copied',
      title: sc.displayNamePtMz,
      capabilityUsed: 'creative-shortcuts',
      targetAdapterName: 'Explorar',
      executionMode: 'curated_template',
      promptPreview: sc.promptExample.slice(0, 220),
      fullPromptText: sc.promptExample,
    });
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleUseShortcut = (sc: ShortcutDefinition) => {
    triggerHaptic('medium');
    const q = new URLSearchParams({
      atalhos: sc.command,
      intensidade: sc.creativeIntensity.default,
      ideia: sc.practicalExamplePtMz,
    });
    navigate(`/criar?${q.toString()}`);
  };

  return (
    <div className="space-y-6 px-4 pt-5 pb-12 md:px-8 md:pt-8">
      {/* Header + Search + View Switcher */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F6F6F4] md:text-3xl">
            Explorar
          </h1>
          <p className="mt-1 text-sm text-[#A4A7AD]">
            Desliza, descobre e usa qualquer estilo num toque.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-[#303238] bg-[#151619] px-3 py-2 focus-within:border-[#FF681C]/60 sm:w-64 sm:flex-initial">
            <Search className="h-4 w-4 shrink-0 text-[#A4A7AD]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Procurar estilo…"
              className="w-full bg-transparent text-xs text-[#F6F6F4] placeholder-[#A4A7AD]/60 outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar pesquisa"
                className="text-[#A4A7AD] hover:text-[#F6F6F4] tap-press"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <SegmentedToggle<ExploreLayoutMode>
            layoutId="explore-view-mode"
            ariaLabel="Modo de visualização"
            compact
            value={effectiveMode}
            onChange={(next) => {
              if (next === 'grouped') {
                setSelectedPackId('all');
                setQuery('');
              }
              setLayoutMode(next);
            }}
            options={[
              ...(selectedPackId === 'all' && !hasQuery
                ? [{ value: 'grouped' as const, label: 'Colecções', icon: <Layers className="h-3.5 w-3.5" /> }]
                : []),
              { value: 'grid', label: 'Grade', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
              { value: 'list', label: 'Lista', icon: <List className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>
      </div>

      {/* Category Filter Strip with Animated Active Pill */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setSelectedPackId('all');
          }}
          className={`relative inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors tap-press ${
            selectedPackId === 'all'
              ? 'text-[#0D0E10]'
              : 'border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:border-[#474A52] hover:text-[#F6F6F4]'
          }`}
        >
          {selectedPackId === 'all' && (
            <motion.span
              layoutId="explore-cat-active"
              transition={SPRING_SNAPPY}
              className="absolute inset-0 rounded-full bg-[#F6F6F4]"
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Todos</span>
          </span>
        </button>

        {SHORTCUT_PACK_CATEGORIES.map((pack) => {
          const active = selectedPackId === pack.id;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSelectedPackId(active ? 'all' : pack.id);
              }}
              className={`relative min-h-[38px] shrink-0 rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors tap-press ${
                active
                  ? 'text-[#0D0E10]'
                  : 'border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:border-[#474A52] hover:text-[#F6F6F4]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="explore-cat-active"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full bg-[#F6F6F4]"
                />
              )}
              <span className="relative z-10">{pack.titlePtMz}</span>
            </button>
          );
        })}
      </div>

      {/* Featured Ready Ideas Hero Carousel (when viewing All with no search) */}
      {selectedPackId === 'all' && !hasQuery && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#FF9B28]" />
              <h2 className="text-base font-extrabold text-[#F6F6F4]">Ideias prontas</h2>
            </div>
            <span className="text-[11px] font-medium text-[#A4A7AD] md:hidden">Desliza</span>
          </div>

          <CarouselRail
            ariaLabel="Ideias prontas"
            itemCount={SHORTCUT_COMBINATION_PRESETS.length}
            showDots
          >
            {SHORTCUT_COMBINATION_PRESETS.map((preset) => (
              <motion.article
                key={preset.id}
                whileTap={{ scale: 0.985 }}
                transition={SPRING_SNAPPY}
                className="group flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-[#303238] bg-[#1C1E22] transition-colors hover:border-[#474A52]"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0E10]">
                  <StudioImage
                    src={preset.thumbnail}
                    alt={preset.namePtMz}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1E22] via-transparent to-transparent" />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="text-sm font-extrabold text-[#F6F6F4]">{preset.namePtMz}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#A4A7AD]">
                    {preset.conceptSummaryPtMz}
                  </p>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => {
                      triggerHaptic('medium');
                      const q = new URLSearchParams({
                        atalhos: preset.commands.join(','),
                        intensidade: preset.defaultIntensity,
                        ideia: preset.exampleUserPromptPtMz,
                      });
                      navigate(`/criar?${q.toString()}`);
                    }}
                    className="mt-3 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#FF681C] px-3 py-2 text-xs font-bold text-[#F6F6F4] transition-colors hover:bg-[#ff7835]"
                  >
                    <span>Usar agora</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </motion.article>
            ))}
          </CarouselRail>
        </section>
      )}

      {/* Dynamic Layout Area: Grouped Horizontal Rails OR 2-Col Visual Grid OR Compact List Menu */}
      <AnimatePresence mode="wait">
        {effectiveMode === 'grouped' ? (
          <motion.div
            key="grouped-rails"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_SETTLE }}
            className="space-y-7"
          >
            {groupedPacks.map(({ pack, items }) => (
              <section key={pack.id} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-extrabold text-[#F6F6F4]">
                      {pack.titlePtMz}
                    </h2>
                    <p className="truncate text-xs text-[#A4A7AD]">{pack.descriptionPtMz}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedPackId(pack.id);
                    }}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-0.5 rounded-full px-2.5 text-xs font-bold text-[#A4A7AD] transition hover:bg-[#1C1E22] hover:text-[#F6F6F4] tap-press"
                  >
                    <span>Ver todos</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <CarouselRail ariaLabel={pack.titlePtMz}>
                  {items.map((sc) => (
                    <article
                      key={sc.id}
                      className="group flex w-[178px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#303238] bg-[#1C1E22] transition-colors hover:border-[#474A52] tap-card sm:w-[214px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSelectedShortcut(sc);
                        }}
                        className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D0E10] text-left"
                      >
                        <StudioImage
                          src={sc.previewThumbnail}
                          alt={sc.displayNamePtMz}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1C1E22] via-[#1C1E22]/15 to-transparent" />
                      </button>

                      <div className="flex flex-1 flex-col p-3">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setSelectedShortcut(sc);
                          }}
                          className="text-left"
                        >
                          <h3 className="line-clamp-1 text-xs font-extrabold text-[#F6F6F4] sm:text-[13px]">
                            {sc.displayNamePtMz}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#A4A7AD]">
                            {sc.shortDescriptionPtMz}
                          </p>
                        </button>

                        <div className="mt-auto flex items-center gap-1.5 pt-3">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            transition={SPRING_SNAPPY}
                            onClick={() => handleUseShortcut(sc)}
                            className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#FF681C] px-2.5 py-1.5 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
                          >
                            <span>Usar</span>
                            <ArrowRight className="h-3 w-3" />
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            transition={SPRING_SNAPPY}
                            onClick={() => void handleCopyTemplate(sc)}
                            aria-label={`Copiar ${sc.displayNamePtMz}`}
                            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#151619] text-[#A4A7AD] hover:border-[#474A52] hover:text-[#F6F6F4]"
                          >
                            {copiedId === sc.id ? (
                              <Check className="h-3.5 w-3.5 text-[#FF9B28]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </motion.button>
                        </div>
                      </div>
                    </article>
                  ))}
                </CarouselRail>
              </section>
            ))}
          </motion.div>
        ) : effectiveMode === 'grid' ? (
          <motion.section
            key={`grid-${selectedPackId}-${query}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_SETTLE }}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          >
            {filteredShortcuts.map((sc) => (
              <article
                key={sc.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#303238] bg-[#1C1E22] transition-colors hover:border-[#474A52] tap-card sm:rounded-3xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedShortcut(sc);
                  }}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D0E10] text-left"
                >
                  <StudioImage
                    src={sc.previewThumbnail}
                    alt={sc.displayNamePtMz}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1E22] via-[#1C1E22]/15 to-transparent" />
                </button>

                <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedShortcut(sc);
                    }}
                    className="text-left"
                  >
                    <h3 className="line-clamp-1 text-xs font-extrabold text-[#F6F6F4] sm:text-sm">
                      {sc.displayNamePtMz}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#A4A7AD]">
                      {sc.shortDescriptionPtMz}
                    </p>
                  </button>

                  <div className="mt-auto flex items-center gap-1.5 pt-3">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => handleUseShortcut(sc)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#FF681C] px-2.5 py-1.5 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
                    >
                      <span>Usar</span>
                      <ArrowRight className="h-3 w-3" />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => void handleCopyTemplate(sc)}
                      aria-label={`Copiar ${sc.displayNamePtMz}`}
                      className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#151619] text-[#A4A7AD] hover:border-[#474A52] hover:text-[#F6F6F4]"
                    >
                      {copiedId === sc.id ? (
                        <Check className="h-3.5 w-3.5 text-[#FF9B28]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </motion.button>
                  </div>
                </div>
              </article>
            ))}
          </motion.section>
        ) : (
          <motion.section
            key={`list-${selectedPackId}-${query}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_SETTLE }}
            className="overflow-hidden rounded-3xl border border-[#303238] bg-[#151619] divide-y divide-[#303238]/60"
          >
            {filteredShortcuts.map((sc) => (
              <div
                key={sc.id}
                className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[#1C1E22]/80"
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedShortcut(sc);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left tap-press"
                >
                  <div className="h-12 w-14 shrink-0 overflow-hidden rounded-xl bg-[#0D0E10]">
                    <StudioImage
                      src={sc.previewThumbnail}
                      alt={sc.displayNamePtMz}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-extrabold text-[#F6F6F4]">
                      {sc.displayNamePtMz}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#A4A7AD]">
                      {sc.shortDescriptionPtMz}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => void handleCopyTemplate(sc)}
                    aria-label={`Copiar ${sc.displayNamePtMz}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:text-[#F6F6F4]"
                  >
                    {copiedId === sc.id ? (
                      <Check className="h-3.5 w-3.5 text-[#FF9B28]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => handleUseShortcut(sc)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#FF681C] px-3 py-1.5 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
                  >
                    <span>Usar</span>
                    <ArrowRight className="h-3 w-3" />
                  </motion.button>
                </div>
              </div>
            ))}
          </motion.section>
        )}
      </AnimatePresence>

      {filteredShortcuts.length === 0 && (
        <div className="rounded-3xl border border-dashed border-[#303238] bg-[#151619] px-5 py-12 text-center">
          <p className="text-sm font-bold text-[#F6F6F4]">Nenhum estilo encontrado</p>
          <p className="mt-1 text-xs text-[#A4A7AD]">Tenta outra palavra ou escolhe outra categoria.</p>
        </div>
      )}

      <ShortcutDetailModal shortcut={selectedShortcut} onClose={() => setSelectedShortcut(null)} />
    </div>
  );
}
