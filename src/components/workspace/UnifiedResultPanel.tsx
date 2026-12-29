import { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  Download,
  FileText,
  Bookmark,
  AlertTriangle,
  Film,
  Layers,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import type { PulmaCapabilityId, PulmaProject } from '../../types/pulma';
import { usePulma } from '../../context/PulmaContext';
import { getPlatformById } from '../../data/platforms';
import { CREATIVE_INTENSITY_LABELS_PT } from '../../schemas/shortcutPackSchema';
import { ANIMATION_MODE_LABELS_PT } from '../../schemas/animationEngineeringSchema';
import { slugifyFilename, triggerFileDownload } from '../../utils/promptBuilder';
import { AdvancedDetails } from '../ui/AdvancedDetails';

const CAPABILITY_LABELS: Record<PulmaCapabilityId, string> = {
  'commercial-ad-design': 'Direcção Publicitária Comercial',
  'visual-reverse-engineering': 'Engenharia Reversa Visual',
  'animation-engineering': 'Engenharia de Animação & Vídeo',
  'creative-shortcuts': 'Atalhos Criativos Avançados',
};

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
  const isLive = project.executionMode === 'gemini_live_multimodal';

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
          `ANÁLISE VISUAL — MODO ANALYZE`,
          `Categoria: ${a.image_profile.category}`,
          `Meio: ${a.image_profile.visual_medium}`,
          `Objectivo: ${a.image_profile.objective}`,
          '',
          'MAPA DE COMPOSIÇÃO:',
          ...a.composition_map.map(
            (c) =>
              `- [${c.priority}] ${c.element}: ${c.position}${c.x_pct ? ` (X ${c.x_pct}, Y ${c.y_pct || '—'})` : ''}`,
          ),
          '',
          `Luz: ${a.art_direction.lighting}`,
          `Psicologia: ${a.psychology}`,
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

  const handleCopy = async (key: string, text: string, label: string) => {
    if (!text.trim()) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    notify(label, 'Pronto para colar na plataforma externa (não executado dentro da PULMA).', 'success');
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
    notify('Projecto guardado', 'Disponível na secção Projectos.', 'success');
  };

  const handleExportTxt = () => {
    const slug = slugifyFilename(project.name);
    const body = [
      `PULMA AI — ${project.name}`,
      `Especialista: ${CAPABILITY_LABELS[routedCapability]}`,
      `Destino: ${platform.name} (${project.format})`,
      `Modo: ${isLive ? 'Gemini Live Multimodal' : 'Compilador Especialista Determinístico (Sem API Live)'}`,
      '',
      '=== PROMPT PRINCIPAL ===',
      primaryPrompt,
      negativeText ? `\n=== RESTRIÇÕES NEGATIVAS ===\n${negativeText}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    triggerFileDownload(body, `${slug}.txt`, 'text/plain;charset=utf-8');
    notify('TXT exportado', `${slug}.txt descarregado.`, 'success');
  };

  const handleExportMd = () => {
    const slug = slugifyFilename(project.name);
    const body = [
      `# ${project.name}`,
      `- **Especialista:** ${CAPABILITY_LABELS[routedCapability]}`,
      `- **Destino:** ${platform.name} (${project.format})`,
      `- **Origem da Execução:** ${isLive ? 'Gemini Live Multimodal' : 'Compilador Especialista Determinístico'}`,
      '',
      '## Prompt Principal',
      '```text',
      primaryPrompt,
      '```',
      negativeText ? `\n## Restrições Negativas\n\`\`\`text\n${negativeText}\n\`\`\`` : '',
    ]
      .filter(Boolean)
      .join('\n');
    triggerFileDownload(body, `${slug}.md`, 'text/markdown;charset=utf-8');
    notify('Markdown exportado', `${slug}.md descarregado.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Honest Execution & Specialist Attribution Header */}
      <section className="rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#FF681C]/40 bg-[#FF681C]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#FF9B28]">
                {CAPABILITY_LABELS[routedCapability]}
              </span>
              <span className="rounded-full border border-[#303238] bg-[#1C1E22] px-2.5 py-0.5 pulma-mono text-[10px] font-semibold text-[#F6F6F4]">
                {platform.name} · {project.format}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                  isLive
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                }`}
              >
                {isLive
                  ? 'Gemini Live Multimodal'
                  : 'Regras Especialistas (Gemini Não Configurado)'}
              </span>
            </div>
            <h2 className="mt-2.5 text-lg font-extrabold tracking-tight text-[#F6F6F4] sm:text-xl">
              {project.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#303238] bg-[#1C1E22] px-3.5 py-2 text-xs font-bold text-[#F6F6F4] transition hover:border-[#FF681C]/60"
          >
            <Bookmark className="h-3.5 w-3.5 text-[#FF9B28]" />
            <span>Guardar</span>
          </button>
        </div>

        {/* Honest notice when Gemini is NOT_CONFIGURED or binary media pixels were uninspected */}
        {project.honestExecutionNoticePtMz && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/8 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-100/90">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{project.honestExecutionNoticePtMz}</span>
          </div>
        )}

        {/* Primary Prompt Box */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-[#303238] bg-[#0D0E10]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#303238] bg-[#1C1E22] px-3.5 py-2.5">
            <span className="pulma-mono text-[10px] font-bold tracking-wider text-[#FF9B28] uppercase">
              Prompt pronto para {platform.name}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportTxt}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#303238] bg-[#151619] px-2.5 py-1 text-[11px] font-semibold text-[#A4A7AD] hover:text-[#F6F6F4]"
              >
                <Download className="h-3 w-3" /> TXT
              </button>
              <button
                type="button"
                onClick={handleExportMd}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#303238] bg-[#151619] px-2.5 py-1 text-[11px] font-semibold text-[#A4A7AD] hover:text-[#F6F6F4]"
              >
                <FileText className="h-3 w-3" /> MD
              </button>
            </div>
          </div>
          <pre className="pulma-mono max-h-[420px] overflow-auto whitespace-pre-wrap p-4 text-xs leading-relaxed text-[#F6F6F4]/92">
            {primaryPrompt}
          </pre>
        </div>

        {/* Primary Copy CTA */}
        <button
          type="button"
          onClick={() => handleCopy('primary', primaryPrompt, 'Prompt copiado')}
          className="mt-3.5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#FF681C] px-6 py-3 text-sm font-extrabold text-[#F6F6F4] transition hover:bg-[#ff7835] active:scale-[0.99] pulma-ember-ring"
        >
          {copiedKey === 'primary' ? (
            <>
              <Check className="h-4 w-4" />
              <span>Prompt copiado</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>Copiar prompt</span>
            </>
          )}
        </button>

        {negativeText && (
          <div className="mt-3">
            <AdvancedDetails title="Restrições negativas">
              <div className="flex items-start justify-between gap-3">
                <p className="pulma-mono text-[11px] leading-relaxed text-[#A4A7AD]">
                  {negativeText}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy('neg', negativeText, 'Restrições copiadas')}
                  className="shrink-0 rounded-lg border border-[#303238] bg-[#1C1E22] px-2.5 py-1.5 text-[11px] font-bold text-[#F6F6F4] hover:border-[#FF681C]"
                >
                  {copiedKey === 'neg' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </AdvancedDetails>
          </div>
        )}
      </section>

      {/* /conceptforge 3 Distinct Creative Concepts Selector */}
      {project.shortcutDeliverable?.forgedConcepts && (
        <section className="space-y-3 rounded-3xl border border-[#FF681C]/35 bg-[#151619] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#F6F6F4]">
                3 Conceitos Criativos Distintos
              </h3>
              <p className="mt-0.5 text-[11px] text-[#A4A7AD]">
                Selecciona um conceito para actualizar o prompt principal acima.
              </p>
            </div>
            <span className="rounded-full bg-[#FF681C]/15 px-2.5 py-1 pulma-mono text-[10px] font-bold text-[#FF9B28]">
              {CREATIVE_INTENSITY_LABELS_PT[project.shortcutDeliverable.creativeIntensity]}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {project.shortcutDeliverable.forgedConcepts.map((fc, idx) => {
              const active = project.shortcutDeliverable!.selectedConceptIndex === idx;
              return (
                <button
                  key={fc.conceptId}
                  type="button"
                  onClick={async () => {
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
                    notify('Conceito seleccionado', fc.conceptName, 'success');
                  }}
                  className={`flex flex-col rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#FF681C] bg-[#FF681C]/12'
                      : 'border-[#303238] bg-[#1C1E22] hover:border-[#FF681C]/50'
                  }`}
                >
                  <span className="pulma-mono text-[9px] font-bold text-[#FF9B28] uppercase">
                    Conceito {idx + 1} {active ? '· Activo' : ''}
                  </span>
                  <span className="mt-1 text-xs font-extrabold text-[#F6F6F4]">
                    {fc.conceptName}
                  </span>
                  <span className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[#A4A7AD]">
                    {fc.coreVisualIdea}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Animation Engineering Deliverable (ANIMATE.md v2.0 Timecoded Beats) */}
      {project.animationDeliverable && (
        <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-[#FF681C]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#F6F6F4]">
                  Storyboard Timecoded · {ANIMATION_MODE_LABELS_PT[project.animationDeliverable.mode]}
                </h3>
                <p className="text-[11px] text-[#A4A7AD]">
                  {project.animationDeliverable.durationSec}s · Meio: {project.animationDeliverable.medium} · Todos os beats disponíveis para cópia
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const allBeats = project.animationDeliverable!.timecodedBeats
                  .map(
                    (b) =>
                      `Beat ${String(b.beatNumber).padStart(2, '0')} (${b.timecode}) — ${b.shotAndState}\nAcção: ${b.subjectProductAction}\nCâmara: ${b.camera}\nÁudio: ${b.audioCue}`,
                  )
                  .join('\n\n');
                void handleCopy('all-beats', allBeats, 'Todos os beats copiados');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-xs font-bold text-[#F6F6F4] hover:border-[#FF681C]"
            >
              {copiedKey === 'all-beats' ? <Check className="h-3.5 w-3.5 text-[#FF9B28]" /> : <Copy className="h-3.5 w-3.5 text-[#FF9B28]" />}
              <span>Copiar todos os beats</span>
            </button>
          </div>

          <div className="space-y-2">
            {project.animationDeliverable.timecodedBeats.map((beat) => (
              <div
                key={beat.beatNumber}
                className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="pulma-mono text-[10px] font-bold text-[#FF9B28]">
                      BEAT {String(beat.beatNumber).padStart(2, '0')} · {beat.timecode}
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
                        `Beat ${beat.beatNumber} copiado`,
                      )
                    }
                    className="rounded-lg bg-[#24272C] px-2.5 py-1 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#303238]"
                  >
                    {copiedKey === `beat-${beat.beatNumber}` ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#A4A7AD]">
                  {beat.subjectProductAction}
                </p>
                <p className="mt-1 text-[11px] text-[#F6F6F4]/80">
                  <strong className="text-[#FF9B28]">Câmara:</strong> {beat.camera}
                </p>
              </div>
            ))}
          </div>

          <AdvancedDetails title="Locks de continuidade e cue sheet de áudio">
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {project.animationDeliverable.continuityLocks.map((cl) => (
                  <span
                    key={cl.lock}
                    className="rounded-lg border border-[#303238] bg-[#1C1E22] px-2.5 py-1 pulma-mono text-[10px] font-semibold text-[#F6F6F4]"
                  >
                    {cl.lock}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-[#A4A7AD]">
                {project.animationDeliverable.audioSyncDirection.limitationNotePtMz}
              </p>
            </div>
          </AdvancedDetails>
        </section>
      )}

      {/* Commercial Layout Blueprint & Exact Copy */}
      {project.pipelineDeliverable && !project.animationDeliverable && (
        <section className="space-y-3 rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#FF9B28]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#F6F6F4]">
                  Copy Exacta & Mapa de Layout Text-Safe
                </h3>
                <p className="text-[11px] text-[#A4A7AD]">
                  {project.pipelineDeliverable.creativeDirection.styleSource ===
                  'pulma_internal_knowledge'
                    ? 'Estilo: Biblioteca Interna PULMA (zero herança de materiais de origem).'
                    : 'Estilo: Referência de estilo explicitamente autorizada.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const bp = project.pipelineDeliverable!.layoutBlueprint;
                const txt = [
                  `TÍTULO: ${bp.exactCopy.headline}`,
                  bp.exactCopy.supportingLine ? `APOIO: ${bp.exactCopy.supportingLine}` : '',
                  bp.exactCopy.priceDisplay ? `PREÇO: ${bp.exactCopy.priceDisplay}` : '',
                  bp.exactCopy.ctaText ? `CTA: ${bp.exactCopy.ctaText}` : '',
                  bp.exactCopy.contactLine ? `CONTACTO: ${bp.exactCopy.contactLine}` : '',
                  '',
                  `TOPO: ${bp.zones.topHeaderZone}`,
                  `TÍTULO: ${bp.zones.headlineZone}`,
                  `PRODUTO: ${bp.zones.heroProductZone}`,
                  `PREÇO: ${bp.zones.priceAndOfferZone}`,
                  `CTA: ${bp.zones.ctaAndContactZone}`,
                ]
                  .filter(Boolean)
                  .join('\n');
                void handleCopy('bp', txt, 'Mapa de layout copiado');
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-xs font-bold text-[#F6F6F4] hover:border-[#FF681C]"
            >
              {copiedKey === 'bp' ? <Check className="h-3.5 w-3.5 text-[#FF9B28]" /> : <Copy className="h-3.5 w-3.5 text-[#FF9B28]" />}
              <span>Copiar layout</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3">
              <p className="pulma-mono text-[9px] text-[#FF9B28] uppercase">Copy exacta</p>
              <p className="mt-1 text-xs font-bold text-[#F6F6F4]">
                {project.pipelineDeliverable.layoutBlueprint.exactCopy.headline}
              </p>
              {project.pipelineDeliverable.layoutBlueprint.exactCopy.priceDisplay && (
                <p className="mt-0.5 text-xs text-[#FF9B28]">
                  {project.pipelineDeliverable.layoutBlueprint.exactCopy.priceDisplay}
                </p>
              )}
              <p className="mt-0.5 text-[11px] text-[#A4A7AD]">
                {project.pipelineDeliverable.layoutBlueprint.exactCopy.ctaText}
                {project.pipelineDeliverable.layoutBlueprint.exactCopy.contactLine
                  ? ` · ${project.pipelineDeliverable.layoutBlueprint.exactCopy.contactLine}`
                  : ''}
              </p>
            </div>
            <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3">
              <p className="pulma-mono text-[9px] text-[#A4A7AD] uppercase">Preservação</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#F6F6F4]">
                {project.pipelineDeliverable.layoutBlueprint.editableLogoPreservationRule}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Visual Reverse Engineering Details */}
      {project.vreDeliverable && (
        <section className="space-y-2.5 rounded-3xl border border-[#303238] bg-[#151619] p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#FF681C]" />
            <h3 className="text-sm font-extrabold text-[#F6F6F4]">
              Engenharia Reversa Visual · Modo {project.vreDeliverable.mode}
            </h3>
          </div>
          <p className="text-[11px] text-[#A4A7AD]">
            {project.vreDeliverable.outputStrategy === 'autonomous_without_reference'
              ? 'Prompt autónomo — utilizável sem anexar a imagem original.'
              : `Condicionado por referência (${project.vreDeliverable.generationSubMode}).`}
          </p>
          {project.vreDeliverable.promptOutput && (
            <div className="flex flex-wrap gap-1.5">
              {project.vreDeliverable.promptOutput.fidelity_locks.map((fl) => (
                <span
                  key={fl.lock}
                  className="rounded-lg border border-[#303238] bg-[#1C1E22] px-2.5 py-1 text-[10px] font-semibold text-[#F6F6F4]"
                >
                  {fl.lock}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Compact Editable Factual Confirmation Drawer */}
      {onRecompileWithOverrides && (
        <section className="rounded-3xl border border-[#303238] bg-[#151619] p-4">
          <button
            type="button"
            onClick={() => setEditingFacts((p) => !p)}
            className="flex w-full items-center justify-between text-left"
          >
            <div>
              <p className="text-xs font-extrabold text-[#F6F6F4]">
                Dados factuais detectados (editar se necessário)
              </p>
              <p className="text-[11px] text-[#A4A7AD]">
                Produto, marca, preço, contacto e promoção — sem inventar dados.
              </p>
            </div>
            {editingFacts ? (
              <ChevronUp className="h-4 w-4 text-[#FF9B28]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#A4A7AD]" />
            )}
          </button>

          {editingFacts && (
            <div className="mt-4 space-y-3 border-t border-[#303238] pt-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(
                  [
                    ['product', 'Produto / Serviço'],
                    ['brand', 'Marca'],
                    ['price', 'Preço (MT)'],
                    ['contact', 'Contacto / WhatsApp'],
                    ['promotionalInfo', 'Informação promocional'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className={field === 'promotionalInfo' ? 'sm:col-span-2 block' : 'block'}>
                    <span className="text-[10px] font-bold tracking-wider text-[#A4A7AD] uppercase">
                      {label}
                    </span>
                    <input
                      value={factsDraft[field]}
                      onChange={(e) => setFactsDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                      placeholder={`Opcional — ${label.toLowerCase()}`}
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={recompiling}
                onClick={() => onRecompileWithOverrides(factsDraft)}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#FF681C] px-4 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${recompiling ? 'animate-spin' : ''}`} />
                <span>Actualizar prompt com correcções</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
