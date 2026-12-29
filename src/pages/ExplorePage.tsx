import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy, Search, Sparkles } from 'lucide-react';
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

const DESTINATION_SHORT_NAMES: Record<string, string> = {
  'nano-banana': 'Nano Banana',
  'gpt-image': 'GPT Image',
  'meta-ai': 'Meta AI',
  'midjourney-v7': 'Midjourney',
  'flux-pro': 'Flux',
  'google-flow-veo': 'Google Flow',
  seedance: 'Seedance',
  'kling-ai': 'Kling',
};

export function ExplorePage() {
  const navigate = useNavigate();
  const { recordHistoryEvent, notify } = usePulma();
  const [selectedPackId, setSelectedPackId] = useState<ShortcutPackCategoryId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedShortcut, setSelectedShortcut] = useState<ShortcutDefinition | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const handleCopyTemplate = async (sc: ShortcutDefinition) => {
    await navigator.clipboard.writeText(sc.promptExample);
    setCopiedId(sc.id);
    notify(
      'Template copiado',
      'Prompt copiado — cola no teu gerador externo (não foi executado dentro da PULMA).',
      'success',
    );
    void recordHistoryEvent({
      actionType: 'shortcut_template_copied',
      title: `Template: ${sc.displayNamePtMz} (${sc.command})`,
      capabilityUsed: 'creative-shortcuts',
      targetAdapterName: 'Template Multi-Modelo',
      executionMode: 'curated_template',
      promptPreview: sc.promptExample.slice(0, 220),
      fullPromptText: sc.promptExample,
    });
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="px-4 pt-5 pb-12 md:px-8 md:pt-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="pulma-mono text-[10px] font-bold tracking-[0.16em] text-[#FF9B28] uppercase">
            Biblioteca Visual
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F6F6F4] md:text-3xl">
            Explorar
          </h1>
          <p className="mt-1 text-sm text-[#A4A7AD]">
            {ALL_SHORTCUTS.length} métodos criativos distintos prontos para copiar ou usar no Criar.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#303238] bg-[#151619] px-3 py-2 sm:w-72">
          <Search className="h-4 w-4 text-[#A4A7AD]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Procurar efeito ou ideia…"
            className="w-full bg-transparent text-xs text-[#F6F6F4] placeholder-[#A4A7AD]/60 outline-none"
          />
        </div>
      </div>

      {/* Filter Pills by Collection */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSelectedPackId('all')}
          className={`min-h-[38px] shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
            selectedPackId === 'all'
              ? 'bg-[#FF681C] text-[#F6F6F4]'
              : 'border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:text-[#F6F6F4]'
          }`}
        >
          Todos ({ALL_SHORTCUTS.length})
        </button>
        {SHORTCUT_PACK_CATEGORIES.map((pack) => {
          const count = ALL_SHORTCUTS.filter((s) => s.packId === pack.id).length;
          const active = selectedPackId === pack.id;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => setSelectedPackId(active ? 'all' : pack.id)}
              className={`min-h-[38px] shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                active
                  ? 'bg-[#FF681C] text-[#F6F6F4]'
                  : 'border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:text-[#F6F6F4]'
              }`}
            >
              {pack.titlePtMz} ({count})
            </button>
          );
        })}
      </div>

      {/* Recommended Combinations Carousel (only when viewing all) */}
      {selectedPackId === 'all' && !query.trim() && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#FF9B28]" />
            <h2 className="text-base font-extrabold text-[#F6F6F4]">
              Combinações curadas
            </h2>
          </div>
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 no-scrollbar">
            {SHORTCUT_COMBINATION_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="flex w-[260px] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border border-[#303238] bg-[#1C1E22]"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0E10]">
                  <StudioImage
                    src={preset.thumbnail}
                    alt={preset.namePtMz}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1E22] via-transparent to-transparent" />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0D0E10]/85 px-2.5 py-0.5 text-[10px] font-bold text-[#FF9B28] backdrop-blur">
                    {preset.categoryLabelPtMz}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="text-sm font-extrabold text-[#F6F6F4]">{preset.namePtMz}</h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#A4A7AD]">
                    {preset.conceptSummaryPtMz}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const q = new URLSearchParams({
                        atalhos: preset.commands.join(','),
                        intensidade: preset.defaultIntensity,
                        ideia: preset.exampleUserPromptPtMz,
                      });
                      navigate(`/criar?${q.toString()}`);
                    }}
                    className="mt-3 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#FF681C] px-3 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
                  >
                    <span>Usar no Criar</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Curated Visual Shortcuts Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredShortcuts.map((sc) => {
          const destNames = Object.keys(sc.modelAdaptations)
            .slice(0, 3)
            .map((id) => DESTINATION_SHORT_NAMES[id] || id);
          const extraCount = Math.max(0, Object.keys(sc.modelAdaptations).length - 3);
          return (
            <article
              key={sc.id}
              className="group flex flex-col overflow-hidden rounded-3xl border border-[#303238] bg-[#1C1E22] transition hover:border-[#FF681C]/65"
            >
              <button
                type="button"
                onClick={() => setSelectedShortcut(sc)}
                className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0E10] text-left"
              >
                <StudioImage
                  src={sc.previewThumbnail}
                  alt={sc.displayNamePtMz}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C1E22] via-[#1C1E22]/20 to-transparent" />
                <span className="absolute top-2.5 right-2.5 rounded-full border border-white/10 bg-[#0D0E10]/85 px-2.5 py-0.5 pulma-mono text-[9px] font-bold text-[#FF9B28] backdrop-blur">
                  {sc.command}
                </span>
              </button>

              <div className="flex flex-1 flex-col p-4">
                <button
                  type="button"
                  onClick={() => setSelectedShortcut(sc)}
                  className="text-left"
                >
                  <h3 className="text-sm font-extrabold text-[#F6F6F4] group-hover:text-[#FF9B28]">
                    {sc.displayNamePtMz}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#A4A7AD]">
                    {sc.shortDescriptionPtMz}
                  </p>
                </button>

                <p className="mt-2.5 text-[10px] font-semibold text-[#A4A7AD]">
                  Destinos: <span className="text-[#F6F6F4]/85">{destNames.join(' · ')}{extraCount > 0 ? ` +${extraCount}` : ''}</span>
                </p>

                <div className="mt-auto grid grid-cols-2 gap-2 pt-3.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyTemplate(sc)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#303238] bg-[#151619] px-2.5 py-2 text-[11px] font-bold text-[#F6F6F4] hover:border-[#FF681C]"
                  >
                    {copiedId === sc.id ? (
                      <Check className="h-3.5 w-3.5 text-[#FF9B28]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#FF9B28]" />
                    )}
                    <span>{copiedId === sc.id ? 'Copiado' : 'Copiar template'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const q = new URLSearchParams({
                        atalhos: sc.command,
                        intensidade: sc.creativeIntensity.default,
                        ideia: sc.practicalExamplePtMz,
                      });
                      navigate(`/criar?${q.toString()}`);
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#FF681C] px-2.5 py-2 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
                  >
                    <span>Usar</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {filteredShortcuts.length === 0 && (
        <div className="rounded-3xl border border-dashed border-[#303238] bg-[#151619] px-5 py-12 text-center">
          <p className="text-sm font-bold text-[#F6F6F4]">Nenhum atalho encontrado</p>
          <p className="mt-1 text-xs text-[#A4A7AD]">Tenta limpar a pesquisa ou seleccionar outra colecção.</p>
        </div>
      )}

      <ShortcutDetailModal shortcut={selectedShortcut} onClose={() => setSelectedShortcut(null)} />
    </div>
  );
}
