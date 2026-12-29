import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Copy,
  Check,
  Download,
  Bookmark,
  ExternalLink,
  Film,
  Layers,
  ChevronDown,
  RefreshCw,
  Sparkles,
  SlidersHorizontal,
  Image as ImageIcon,
} from 'lucide-react';
import type { PulmaCapabilityId, PulmaProject } from '../../types/pulma';
import { usePulma } from '../../context/PulmaContext';
import { getPlatformById } from '../../data/platforms';
import { slugifyFilename, triggerFileDownload } from '../../utils/promptBuilder';
import { AdvancedDetails } from '../ui/AdvancedDetails';
import { AspectRatioIcon } from '../ui/AspectRatioIcon';
import { EASE_SETTLE, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { triggerHaptic } from '../../utils/haptics';

const PLACEHOLDER_REGEX = /^\[INSERIR\b/i;

function sanitizeCopyField(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed || PLACEHOLDER_REGEX.test(trimmed)) return '';
  return trimmed;
}

interface Props {
  project: PulmaProject;
  onUpdateProject?: (updated: PulmaProject) => void;
  onRecompileWithOverrides?: (overrides: {
    product: string;
    brand: string;
    price: string;
    contact: string;
    promotionalInfo: string;
  }) => Promise<void>;
  recompiling?: boolean;
}

export function UnifiedResultPanel({
  project,
  onUpdateProject,
  onRecompileWithOverrides,
  recompiling,
}: Props) {
  const { platforms, upsertProject, updateProjectPatch, recordHistoryEvent, notify } = usePulma();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingFacts, setEditingFacts] = useState(false);

  const initialFacts = project.assetProfile?.compactConfirmation ?? {
    product: '',
    brand: '',
    price: '',
    contact: '',
    promotionalInfo: '',
  };
  const [factsDraft, setFactsDraft] = useState(initialFacts);

  const platform = getPlatformById(platforms, project.platformId);
  const routedCapability: PulmaCapabilityId = project.routedCapability || 'commercial-ad-design';

  const primaryPrompt = useMemo(() => {
    if (project.animationDeliverable?.compiledPrompt) {
      return project.animationDeliverable.compiledPrompt;
    }
    if (project.shortcutDeliverable) {
      const sd = project.shortcutDeliverable;
      if (sd.forgedConcepts && sd.forgedConcepts[sd.selectedConceptIndex]) {
        return sd.forgedConcepts[sd.selectedConceptIndex].completeGenerationPrompt;
      }
      return sd.compiledPrompt.promptText;
    }
    if (project.vreDeliverable) {
      if (project.vreDeliverable.mode === 'ANALYZE') {
        const a = project.vreDeliverable.analysis;
        return [
          a.image_profile.objective,
          '',
          `Luz: ${a.art_direction.lighting}`,
          `Composição: ${a.composition_map.map((c) => `${c.element} (${c.position})`).join(' · ')}`,
          `Impacto: ${a.psychology}`,
        ].join('\n');
      }
      if (project.vreDeliverable.generatorAdaptation?.deliveredPrompt) {
        return project.vreDeliverable.generatorAdaptation.deliveredPrompt;
      }
      if (project.vreDeliverable.promptOutput?.autonomous_prompt) {
        return project.vreDeliverable.promptOutput.autonomous_prompt;
      }
    }
    if (project.pipelineDeliverable?.compiledPrompt.promptText) {
      return project.pipelineDeliverable.compiledPrompt.promptText;
    }
    return project.creativeBrief || '';
  }, [project]);

  const negativeText = useMemo(() => {
    if (project.animationDeliverable?.negativeConstraints) {
      return project.animationDeliverable.negativeConstraints;
    }
    if (project.shortcutDeliverable?.compiledPrompt.negativePromptText) {
      return project.shortcutDeliverable.compiledPrompt.negativePromptText;
    }
    if (project.vreDeliverable?.generatorAdaptation?.negativeChannel) {
      return project.vreDeliverable.generatorAdaptation.negativeChannel;
    }
    return project.pipelineDeliverable?.compiledPrompt.negativePromptText || '';
  }, [project]);

  const layoutInfo = useMemo(() => {
    const bp = project.pipelineDeliverable?.layoutBlueprint;
    if (!bp || project.animationDeliverable || project.vreDeliverable) return null;
    if (bp.requiresLayoutBlueprint === false) return null;

    const headline = sanitizeCopyField(bp.exactCopy.headline);
    const supportingLine = sanitizeCopyField(bp.exactCopy.supportingLine);
    const priceDisplay = sanitizeCopyField(bp.exactCopy.priceDisplay);
    const ctaText = sanitizeCopyField(bp.exactCopy.ctaText);
    const contactLine = sanitizeCopyField(bp.exactCopy.contactLine);
    const addressOrTerms = sanitizeCopyField(bp.exactCopy.addressOrTerms);

    const hasAnyRealCopy = Boolean(
      headline || supportingLine || priceDisplay || contactLine || addressOrTerms,
    );

    if (!hasAnyRealCopy) return null;

    return {
      headline,
      supportingLine,
      priceDisplay,
      ctaText,
      contactLine,
      addressOrTerms,
    };
  }, [project]);

  const showFactualEditor = Boolean(
    onRecompileWithOverrides &&
      (routedCapability === 'commercial-ad-design' ||
        Boolean(
          initialFacts.product ||
            initialFacts.brand ||
            initialFacts.price ||
            initialFacts.contact ||
            initialFacts.promotionalInfo,
        )),
  );

  const handleCopy = async (key: string, text: string, label: string) => {
    if (!text.trim()) return;
    triggerHaptic('success');
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    notify(label, `Pronto para colar em ${platform.name}.`, 'success');
    void recordHistoryEvent({
      actionType: 'prompt_copied',
      title: `${label}: ${project.name}`,
      capabilityUsed: routedCapability,
      targetAdapterName: platform.name,
      executionMode: project.executionMode || 'deterministic_specialist_compiler',
      projectId: project.id,
      promptPreview: text.slice(0, 220),
      fullPromptText: text,
    });
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSave = async () => {
    triggerHaptic('success');
    const saved = await upsertProject({ ...project, status: 'concluido', isDemo: false });
    onUpdateProject?.(saved);
    void recordHistoryEvent({
      actionType: 'project_saved',
      title: `Guardado: ${saved.name}`,
      capabilityUsed: routedCapability,
      targetAdapterName: platform.name,
      executionMode: project.executionMode || 'deterministic_specialist_compiler',
      projectId: saved.id,
    });
    notify('Guardado', 'Disponível nos teus Projectos.', 'success');
  };

  const handleExportTxt = () => {
    triggerHaptic('light');
    const slug = slugifyFilename(project.name);
    const body = [
      `${project.name} (${platform.name} · ${project.format})`,
      '',
      primaryPrompt,
      negativeText ? `\nEvitar:\n${negativeText}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    triggerFileDownload(body, `${slug}.txt`, 'text/plain;charset=utf-8');
    notify('Ficheiro guardado', `${slug}.txt descarregado.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Main Deliverable Card */}
      <section className="rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A4A7AD]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F6F6F4]/90">
                {platform.category === 'video' ? (
                  <Film className="h-3.5 w-3.5 text-[#A4A7AD]" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5 text-[#A4A7AD]" />
                )}
                <span>{platform.name}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 pulma-mono text-[11px]">
                <AspectRatioIcon ratio={project.format} className="h-3.5 w-3.5 text-[#A4A7AD]" />
                <span>{project.format}</span>
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-[#F6F6F4] sm:text-xl">
              {project.name}
            </h2>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={handleSave}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#303238] bg-[#1C1E22] px-3.5 py-2 text-xs font-bold text-[#F6F6F4] transition-colors hover:border-[#474A52]"
          >
            <Bookmark className="h-3.5 w-3.5 text-[#A4A7AD]" />
            <span>Guardar</span>
          </motion.button>
        </div>

        {/* Primary Output Box */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-[#303238] bg-[#0D0E10]">
          <div className="flex items-center justify-between gap-2 border-b border-[#303238] bg-[#1C1E22] px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A4A7AD]">
              <Sparkles className="h-3.5 w-3.5 text-[#FF9B28]" />
              <span>Pronto para {platform.name}</span>
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={handleExportTxt}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#303238] bg-[#151619] px-2.5 py-1 text-[11px] font-semibold text-[#A4A7AD] transition-colors hover:text-[#F6F6F4]"
            >
              <Download className="h-3 w-3" />
              <span>Descarregar</span>
            </motion.button>
          </div>
          <pre className="pulma-mono max-h-[380px] overflow-auto whitespace-pre-wrap p-4 text-xs leading-relaxed text-[#F6F6F4]/92">
            {primaryPrompt}
          </pre>
        </div>

        {/* Primary Actions: Copy + Open Platform */}
        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row">
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={() => handleCopy('primary', primaryPrompt, 'Copiado')}
            className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full bg-[#FF681C] px-6 py-3 text-sm font-extrabold text-[#F6F6F4] transition-colors hover:bg-[#ff7835] pulma-ember-ring"
          >
            <AnimatePresence mode="wait" initial={false}>
              {copiedKey === 'primary' ? (
                <motion.span
                  key="copied"
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="inline-flex items-center gap-2"
                >
                  <Check className="h-4 w-4" />
                  <span>Copiado</span>
                </motion.span>
              ) : (
                <motion.span
                  key="copy"
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="inline-flex items-center gap-2"
                >
                  <Copy className="h-4 w-4" />
                  <span>Copiar</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          <motion.a
            whileTap={{ scale: 0.97 }}
            transition={SPRING_SNAPPY}
            href={platform.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#303238] bg-[#1C1E22] px-5 py-3 text-xs font-bold text-[#F6F6F4] transition-colors hover:border-[#474A52]"
          >
            <span>Abrir {platform.name}</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#A4A7AD]" />
          </motion.a>
        </div>

        {negativeText && platform.supportsNegativePrompt && (
          <div className="mt-3">
            <AdvancedDetails title="O que evitar">
              <div className="flex items-start justify-between gap-3">
                <p className="pulma-mono text-[11px] leading-relaxed text-[#A4A7AD]">
                  {negativeText}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy('neg', negativeText, 'Copiado')}
                  className="shrink-0 rounded-lg border border-[#303238] bg-[#1C1E22] px-2.5 py-1.5 text-[11px] font-bold text-[#F6F6F4] hover:border-[#474A52] tap-press"
                >
                  {copiedKey === 'neg' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </AdvancedDetails>
          </div>
        )}
      </section>

      {/* 3 Creative Options Selector — swipeable horizontal cards on mobile, 3-col grid on desktop */}
      {project.shortcutDeliverable?.forgedConcepts && (
        <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#F6F6F4]">
              <Sparkles className="h-4 w-4 text-[#FF9B28]" />
              <span>Escolhe uma opção</span>
            </h3>
            <p className="mt-0.5 text-xs text-[#A4A7AD]">
              Desliza e toca numa ideia para actualizar o resultado acima.
            </p>
          </div>
          <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 no-scrollbar sm:grid sm:grid-cols-3 sm:overflow-visible">
            {project.shortcutDeliverable.forgedConcepts.map((fc, idx) => {
              const active = project.shortcutDeliverable!.selectedConceptIndex === idx;
              return (
                <motion.button
                  key={fc.conceptId}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={async () => {
                    triggerHaptic('light');
                    const updatedSd = {
                      ...project.shortcutDeliverable!,
                      selectedConceptIndex: idx,
                      compiledPrompt: {
                        ...project.shortcutDeliverable!.compiledPrompt,
                        promptText: fc.completeGenerationPrompt,
                      },
                    };
                    const next = await updateProjectPatch(project.id, { shortcutDeliverable: updatedSd });
                    if (next) onUpdateProject?.(next);
                    notify('Opção seleccionada', fc.conceptName, 'success');
                  }}
                  className={`flex w-[240px] shrink-0 snap-start flex-col rounded-2xl border p-3.5 text-left transition-colors sm:w-auto ${
                    active
                      ? 'border-[#FF681C]/70 bg-[#24272C]'
                      : 'border-[#303238] bg-[#1C1E22] hover:border-[#474A52]'
                  }`}
                >
                  <span className={`text-[11px] font-semibold ${active ? 'text-[#FF9B28]' : 'text-[#A4A7AD]'}`}>
                    Opção {idx + 1} {active ? '· Activa' : ''}
                  </span>
                  <span className="mt-1 text-xs font-extrabold text-[#F6F6F4]">
                    {fc.conceptName}
                  </span>
                  <span className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[#A4A7AD]">
                    {fc.coreVisualIdea}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>
      )}

      {/* Video Scenes — swipeable scene cards on mobile, 2-column cards on desktop */}
      {project.animationDeliverable && (
        <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-[#FF9B28]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#F6F6F4]">Cenas do vídeo</h3>
                <p className="text-xs text-[#A4A7AD] tabular-nums">
                  {project.animationDeliverable.durationSec}s · {project.animationDeliverable.timecodedBeats.length} cenas
                </p>
              </div>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={SPRING_SNAPPY}
              onClick={() => {
                const allBeats = project.animationDeliverable!.timecodedBeats
                  .map(
                    (b) =>
                      `Cena ${b.beatNumber} (${b.timecode}) — ${b.shotAndState}\nAcção: ${b.subjectProductAction}\nCâmara: ${b.camera}\nSom: ${b.audioCue}`,
                  )
                  .join('\n\n');
                void handleCopy('all-beats', allBeats, 'Cenas copiadas');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-xs font-bold text-[#F6F6F4] hover:border-[#474A52]"
            >
              {copiedKey === 'all-beats' ? <Check className="h-3.5 w-3.5 text-[#FF9B28]" /> : <Copy className="h-3.5 w-3.5 text-[#A4A7AD]" />}
              <span>Copiar cenas</span>
            </motion.button>
          </div>

          <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 no-scrollbar sm:grid sm:grid-cols-2 sm:overflow-visible">
            {project.animationDeliverable.timecodedBeats.map((beat) => (
              <div
                key={beat.beatNumber}
                className="flex w-[270px] shrink-0 snap-start flex-col rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5 sm:w-auto"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="pulma-mono text-[11px] font-semibold text-[#A4A7AD] tabular-nums">
                      Cena {beat.beatNumber} · {beat.timecode}
                    </span>
                    <h4 className="mt-0.5 text-xs font-extrabold text-[#F6F6F4]">
                      {beat.shotAndState}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `beat-${beat.beatNumber}`,
                        `[${beat.timecode}] ${beat.shotAndState}\nAction: ${beat.subjectProductAction}\nCamera: ${beat.camera}\nAudio: ${beat.audioCue}`,
                        `Cena ${beat.beatNumber} copiada`,
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#24272C] px-2.5 py-1 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#303238] tap-press"
                  >
                    {copiedKey === `beat-${beat.beatNumber}` ? <Check className="h-3 w-3 text-[#FF9B28]" /> : <Copy className="h-3 w-3 text-[#A4A7AD]" />}
                    <span>{copiedKey === `beat-${beat.beatNumber}` ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A4A7AD]">
                  {beat.subjectProductAction}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Text for Design */}
      {layoutInfo && (
        <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#A4A7AD]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#F6F6F4]">Texto para o teu design</h3>
                <p className="text-xs text-[#A4A7AD]">
                  Adiciona este texto por cima da imagem final para ficar nítido.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const txt = [
                  layoutInfo.headline,
                  layoutInfo.supportingLine,
                  layoutInfo.priceDisplay,
                  [layoutInfo.ctaText, layoutInfo.contactLine].filter(Boolean).join(' · '),
                  layoutInfo.addressOrTerms,
                ]
                  .filter(Boolean)
                  .join('\n');
                void handleCopy('bp', txt, 'Texto copiado');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-xs font-bold text-[#F6F6F4] hover:border-[#474A52] tap-press"
            >
              {copiedKey === 'bp' ? <Check className="h-3.5 w-3.5 text-[#FF9B28]" /> : <Copy className="h-3.5 w-3.5 text-[#A4A7AD]" />}
              <span>Copiar texto</span>
            </button>
          </div>

          <div className="space-y-1 rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5">
            {layoutInfo.headline && (
              <p className="text-sm font-bold text-[#F6F6F4]">{layoutInfo.headline}</p>
            )}
            {layoutInfo.supportingLine && (
              <p className="text-xs text-[#A4A7AD]">{layoutInfo.supportingLine}</p>
            )}
            {layoutInfo.priceDisplay && (
              <p className="text-sm font-semibold text-[#F6F6F4]">{layoutInfo.priceDisplay}</p>
            )}
            {(layoutInfo.ctaText || layoutInfo.contactLine) && (
              <p className="text-xs text-[#A4A7AD]">
                {[layoutInfo.ctaText, layoutInfo.contactLine].filter(Boolean).join(' · ')}
              </p>
            )}
            {layoutInfo.addressOrTerms && (
              <p className="text-xs text-[#A4A7AD]">{layoutInfo.addressOrTerms}</p>
            )}
          </div>
        </section>
      )}

      {/* Optional Quick Details Drawer */}
      {showFactualEditor && onRecompileWithOverrides && (
        <section className="overflow-hidden rounded-3xl border border-[#303238] bg-[#151619] p-4">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setEditingFacts((p) => !p);
            }}
            className="flex w-full items-center justify-between gap-2 text-left tap-press"
          >
            <div className="flex items-start gap-2.5">
              <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-[#A4A7AD]" />
              <div>
                <p className="text-xs font-extrabold text-[#F6F6F4]">Ajustar detalhes</p>
                <p className="text-xs text-[#A4A7AD]">
                  Altera produto, marca, preço ou contacto se quiseres.
                </p>
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#A4A7AD] transition-transform duration-200 ${
                editingFacts ? 'rotate-180 text-[#F6F6F4]' : ''
              }`}
            />
          </button>

          <AnimatePresence initial={false}>
            {editingFacts && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: EASE_SETTLE }}
                className="overflow-hidden"
              >
                <div className="mt-4 space-y-3 border-t border-[#303238] pt-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        ['product', 'Produto ou serviço'],
                        ['brand', 'Marca'],
                        ['price', 'Preço (MT)'],
                        ['contact', 'Contacto ou WhatsApp'],
                        ['promotionalInfo', 'Promoção ou detalhe extra'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className={field === 'promotionalInfo' ? 'block sm:col-span-2' : 'block'}>
                        <span className="text-[11px] font-semibold text-[#A4A7AD]">{label}</span>
                        <input
                          value={factsDraft[field]}
                          onChange={(e) => setFactsDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                          placeholder={`Opcional — ${label.toLowerCase()}`}
                        />
                      </label>
                    ))}
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    disabled={recompiling}
                    onClick={() => {
                      triggerHaptic('medium');
                      void onRecompileWithOverrides(factsDraft);
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#FF681C] px-4 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835] disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${recompiling ? 'animate-spin' : ''}`} />
                    <span>Actualizar</span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}
    </div>
  );
}
