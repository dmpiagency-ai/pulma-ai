import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Paperclip,
  Mic,
  MicOff,
  X,
  Sparkles,
  Loader2,
  Image as ImageIcon,
  Film,
  Volume2,
  FileText,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { analyzeImageFileClient, fileToCompressedDataUrl } from '../utils/colorAnalysis';
import {
  ALL_SHORTCUTS,
  resolveShortcutCommand,
} from '../data/shortcutPacks/presetsAndIndex';
import { type CreativeIntensity } from '../schemas/shortcutPackSchema';
import { UnifiedResultPanel } from '../components/workspace/UnifiedResultPanel';
import { StudioImage } from '../components/ui/StudioImage';
import type {
  AspectRatioOption,
  PulmaProject,
  VisualReferenceItem,
} from '../types/pulma';

const FORMATS: AspectRatioOption[] = ['4:5', '9:16', '1:1', '16:9'];

function buildTitleFromIdea(idea: string, refs: VisualReferenceItem[]): string {
  const words = idea.trim().split(/\s+/).filter(Boolean).slice(0, 6).join(' ');
  if (words) return words;
  if (refs.length > 0) return `Projecto — ${refs[0].name.replace(/\.[a-z0-9]+$/i, '')}`;
  return 'Novo projecto PULMA';
}

export function CreateWorkspacePage() {
  const [searchParams] = useSearchParams();
  const { platforms, health, upsertProject, recordHistoryEvent, notify } = usePulma();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [idea, setIdea] = useState(searchParams.get('ideia') || searchParams.get('intencao') || '');
  const [references, setReferences] = useState<VisualReferenceItem[]>([]);
  const [uploading, setUploading] = useState(false);

  const [selectedShortcuts, setSelectedShortcuts] = useState<string[]>(() => {
    const raw = searchParams.get('atalhos') || '';
    if (!raw) return [];
    return raw
      .split(',')
      .map((s) => resolveShortcutCommand(s)?.command)
      .filter((c): c is string => Boolean(c));
  });
  const [creativeIntensity, setCreativeIntensity] = useState<CreativeIntensity>(() => {
    const raw = searchParams.get('intensidade') || '';
    if (raw === 'subtle' || raw === 'bold' || raw === 'surreal' || raw === 'cinematic') return raw;
    return 'bold';
  });
  const [shortcutDrawerOpen, setShortcutDrawerOpen] = useState(false);

  const [platformId, setPlatformId] = useState<string>('auto');
  const [format, setFormat] = useState<AspectRatioOption>('4:5');

  const [compiling, setCompiling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<PulmaProject | null>(null);

  const voice = useSpeechRecognition((transcript) => {
    setIdea((prev) => (prev ? `${prev} ${transcript}` : transcript));
  });

  const canCompile = idea.trim().length >= 3 || references.length > 0 || selectedShortcuts.length > 0;

  const hasBinaryMediaWithoutDescription = useMemo(
    () =>
      !health.geminiConfigured &&
      references.some(
        (r) =>
          (r.mediaKind === 'image' || r.mediaKind === 'video' || r.mediaKind === 'audio') &&
          !r.description.trim() &&
          !r.ocrTextHint?.trim(),
      ),
    [health.geminiConfigured, references],
  );

  const toggleShortcut = (cmd: string) => {
    setSelectedShortcuts((prev) => {
      if (prev.includes(cmd)) return prev.filter((c) => c !== cmd);
      const def = resolveShortcutCommand(cmd);
      if (prev.length === 0 && def) {
        setCreativeIntensity(def.creativeIntensity.default);
      }
      return [...prev, cmd];
    });
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const additions: VisualReferenceItem[] = [];
      for (const file of Array.from(files)) {
        const mime = file.type || '';
        const isImage = mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(file.name);
        const isVideo = mime.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(file.name);
        const isAudio = mime.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/i.test(file.name);
        const isText = mime.startsWith('text/') || /\.(txt|md|json|prompt)$/i.test(file.name);

        if (isText) {
          const textContent = await file.text();
          additions.push({
            id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            dataUrl: '',
            role: 'product_reference',
            usageMode: 'source_material',
            mediaKind: 'document',
            mimeType: mime || 'text/plain',
            ocrTextHint: textContent.slice(0, 6000),
            description: textContent.slice(0, 140),
            extractedColors: [],
            contrastLabel: 'Texto',
            aspectLabel: 'Documento',
          });
          continue;
        }

        if (isImage) {
          const dataUrl = await fileToCompressedDataUrl(file);
          const metrics = await analyzeImageFileClient(dataUrl);
          additions.push({
            id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            dataUrl,
            role: /\b(logo|logotipo)\b/i.test(file.name) ? 'brand_logo' : 'product_reference',
            usageMode: 'source_material',
            mediaKind: 'image',
            mimeType: mime || 'image/jpeg',
            description: '',
            extractedColors: metrics.extractedColors,
            contrastLabel: metrics.contrastLabel,
            aspectLabel: metrics.aspectLabel,
          });
          continue;
        }

        additions.push({
          id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          dataUrl: '',
          role: 'product_reference',
          usageMode: 'source_material',
          mediaKind: isVideo ? 'video' : isAudio ? 'audio' : 'document',
          mimeType: mime || 'application/octet-stream',
          description: '',
          extractedColors: [],
          contrastLabel: isVideo ? 'Vídeo' : isAudio ? 'Áudio' : 'Documento',
          aspectLabel: isVideo ? 'Clip' : isAudio ? 'Áudio' : 'Ficheiro',
        });
      }
      setReferences((prev) => [...prev, ...additions]);
    } catch {
      notify('Erro ao anexar ficheiro', 'Tenta novamente com um formato válido.', 'warning');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const updateRef = (id: string, patch: Partial<VisualReferenceItem>) => {
    setReferences((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRef = (id: string) => {
    setReferences((prev) => prev.filter((r) => r.id !== id));
  };

  const executeCompile = async (overrides?: {
    product: string;
    brand: string;
    price: string;
    contact: string;
    promotionalInfo: string;
  }) => {
    if (!canCompile) return;
    setCompiling(true);
    setErrorMsg(null);

    const id = activeResult?.id || `proj-${Date.now()}`;
    const now = new Date().toISOString();
    const effectiveIdea = idea.trim() || selectedShortcuts.join(' ') || `Campanha com ${references[0]?.name || 'materiais carregados'}`;
    const title = buildTitleFromIdea(idea, references);
    const chosenPlatformId = platformId === 'auto' ? undefined : platformId;

    try {
      const resp = await fetch('/api/pipeline/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: id,
          projectName: title,
          specialistId: 'image-prompt',
          objective: title,
          idea: effectiveIdea,
          references,
          platformId: chosenPlatformId,
          format,
          ...(overrides ? { confirmedOverrides: overrides } : {}),
          ...(selectedShortcuts.length > 0
            ? { shortcutCommands: selectedShortcuts, creativeIntensity }
            : {}),
        }),
      });

      if (!resp.ok) {
        const errPayload = await resp.json().catch(() => ({}));
        throw new Error(
          String(errPayload?.error || 'Não foi possível compilar o prompt especialista.'),
        );
      }

      const data = await resp.json();
      const patch = data.projectPatch as Partial<PulmaProject>;
      const resolvedPlatformId =
        patch.animationDeliverable?.targetAdapterId ||
        patch.pipelineDeliverable?.compiledPrompt.targetAdapterId ||
        chosenPlatformId ||
        'nano-banana';
      const resolvedPlatformName =
        platforms.find((p) => p.id === resolvedPlatformId)?.name || resolvedPlatformId;

      const project: PulmaProject = {
        id,
        name: title,
        specialistId: patch.animationDeliverable ? 'video-direction' : 'image-prompt',
        objective: title,
        intention: effectiveIdea,
        answers: {},
        references,
        referenceUrl: '',
        platformId: resolvedPlatformId,
        format,
        visualDNA: patch.visualDNA ?? null,
        creativeBrief: patch.creativeBrief || '',
        artDirectionSummary: patch.artDirectionSummary || '',
        storyboard: patch.storyboard || [],
        productionNotes: patch.productionNotes || [],
        assistantHistory: [],
        thumbnailUrl:
          references.find((r) => r.dataUrl)?.dataUrl || '/media/packs/pack-ai-art-director.png',
        isDemo: false,
        isUnlocked: true,
        status: 'em_producao',
        createdAt: activeResult?.createdAt || now,
        updatedAt: now,
        ...patch,
      };

      setActiveResult(project);
      await upsertProject(project);

      const promptText =
        project.animationDeliverable?.compiledPrompt ||
        project.shortcutDeliverable?.compiledPrompt.promptText ||
        project.vreDeliverable?.generatorAdaptation?.deliveredPrompt ||
        project.pipelineDeliverable?.compiledPrompt.promptText ||
        '';

      void recordHistoryEvent({
        actionType: 'prompt_compiled',
        title: project.name,
        capabilityUsed: project.routedCapability || 'commercial-ad-design',
        targetAdapterName: resolvedPlatformName,
        executionMode: project.executionMode || 'deterministic_specialist_compiler',
        projectId: project.id,
        promptPreview: promptText.slice(0, 220),
        fullPromptText: promptText,
      });

      notify(
        'Prompt compilado',
        project.executionMode === 'gemini_live_multimodal'
          ? 'Gerado via Gemini Live Multimodal.'
          : 'Compilado por regras especialistas (Gemini não configurada).',
        'success',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Verifica a ligação ao servidor local e tenta novamente.',
      );
    } finally {
      setCompiling(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-5 pb-12 md:px-8 md:pt-10">
      {/* Focused Header */}
      <header className="mb-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 md:hidden">
            <img src="/brand/pulma-logo.png" alt="PULMA AI" className="h-8 w-8 object-contain" />
            <span className="text-sm font-extrabold tracking-tight text-[#F6F6F4]">
              PULMA <span className="text-[#FF9B28]">AI</span>
            </span>
          </div>
          <Link
            to="/definicoes"
            className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
              health.geminiConfigured
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                health.geminiConfigured ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {health.geminiConfigured ? 'Gemini Live' : 'Gemini Não Configurado'}
          </Link>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.03em] text-[#F6F6F4] md:text-4xl">
          O que queres <span className="text-[#FF681C]">criar?</span>
        </h1>
        <p className="mt-1.5 text-sm text-[#A4A7AD]">
          Descreve a tua ideia ou junta materiais. A PULMA escolhe internamente a competência especialista certa.
        </p>
      </header>

      {/* Single Unified Creation Composer */}
      <section className="rounded-3xl border border-[#303238] bg-[#151619] p-4 shadow-xl focus-within:border-[#FF681C]/75 md:p-5">
        <textarea
          rows={5}
          value={
            voice.listening && voice.interimText ? `${idea} ${voice.interimText}`.trim() : idea
          }
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Descreve a tua ideia ou adiciona os teus materiais..."
          className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#F6F6F4] placeholder-[#A4A7AD]/60 outline-none md:text-[15px]"
        />

        {voice.errorMsg && <p className="mt-1.5 text-xs text-[#FF9B28]">{voice.errorMsg}</p>}

        {/* Active Shortcuts Chips */}
        {selectedShortcuts.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {selectedShortcuts.map((cmd) => {
              const def = resolveShortcutCommand(cmd);
              return (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => toggleShortcut(cmd)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#FF681C]/50 bg-[#FF681C]/15 px-2.5 py-1 text-[11px] font-bold text-[#FF9B28]"
                >
                  <span>{def?.displayNamePtMz || cmd}</span>
                  <X className="h-3 w-3" />
                </button>
              );
            })}
          </div>
        )}

        {/* Attached Materials List */}
        {references.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[#303238]/70 pt-3">
            {references.map((ref) => {
              const Icon =
                ref.mediaKind === 'video'
                  ? Film
                  : ref.mediaKind === 'audio'
                    ? Volume2
                    : ref.mediaKind === 'document'
                      ? FileText
                      : ImageIcon;
              const isStyle = ref.usageMode === 'style_reference';
              return (
                <div
                  key={ref.id}
                  className="flex items-start gap-3 rounded-2xl border border-[#303238] bg-[#1C1E22] p-2.5"
                >
                  {ref.dataUrl ? (
                    <StudioImage
                      src={ref.dataUrl}
                      alt={ref.name}
                      className="h-12 w-12 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#151619] text-[#FF9B28]">
                      <Icon className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-[#F6F6F4]">{ref.name}</p>
                      <button
                        type="button"
                        onClick={() => removeRef(ref.id)}
                        className="rounded-lg p-1 text-[#A4A7AD] hover:bg-[#24272C] hover:text-red-400"
                        aria-label={`Remover ${ref.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <input
                      value={ref.description}
                      onChange={(e) => updateRef(ref.id, { description: e.target.value })}
                      placeholder="Nota factual opcional (ex.: Sumo manga 150 MT, WhatsApp 84...)"
                      className="w-full rounded-lg border border-[#303238] bg-[#151619] px-2.5 py-1.5 text-[11px] text-[#F6F6F4] placeholder-[#A4A7AD]/50 outline-none focus:border-[#FF681C]"
                    />

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateRef(ref.id, { usageMode: 'source_material' })}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                          !isStyle
                            ? 'bg-[#FF681C]/15 text-[#FF9B28] border border-[#FF681C]/40'
                            : 'bg-[#151619] text-[#A4A7AD] border border-[#303238]'
                        }`}
                      >
                        Material de origem
                      </button>
                      <button
                        type="button"
                        onClick={() => updateRef(ref.id, { usageMode: 'style_reference' })}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                          isStyle
                            ? 'bg-[#FF681C]/15 text-[#FF9B28] border border-[#FF681C]/40'
                            : 'bg-[#151619] text-[#A4A7AD] border border-[#303238]'
                        }`}
                      >
                        Referência de estilo
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {hasBinaryMediaWithoutDescription && (
              <p className="flex items-start gap-1.5 px-1 text-[11px] text-amber-300/90">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  A análise visual automática de pixéis/vídeo aguarda `GEMINI_API_KEY`. Adiciona uma breve nota em cada ficheiro para melhorar a precisão factual.
                </span>
              </p>
            )}
          </div>
        )}

        {/* Composer Controls Bar */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#303238]/70 pt-3">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,audio/*,.txt,.md,.json,.pdf"
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#303238] bg-[#1C1E22] px-3.5 py-1.5 text-xs font-semibold text-[#F6F6F4] hover:border-[#FF681C]"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF681C]" />
            ) : (
              <Paperclip className="h-3.5 w-3.5 text-[#FF9B28]" />
            )}
            <span>Materiais</span>
          </button>

          <button
            type="button"
            onClick={voice.toggle}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              voice.listening
                ? 'border-[#FF681C] bg-[#FF681C] text-[#F6F6F4]'
                : 'border-[#303238] bg-[#1C1E22] text-[#F6F6F4] hover:border-[#FF681C]'
            }`}
            aria-label={voice.listening ? 'Parar ditado' : 'Ditar por voz'}
          >
            {voice.listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-[#FF9B28]" />}
            <span className="hidden sm:inline">{voice.listening ? 'A ouvir…' : 'Ditar'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShortcutDrawerOpen((p) => !p)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              shortcutDrawerOpen || selectedShortcuts.length > 0
                ? 'border-[#FF681C]/60 bg-[#FF681C]/12 text-[#FF9B28]'
                : 'border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:text-[#F6F6F4]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Atalho</span>
          </button>

          <select
            aria-label="Formato"
            value={format}
            onChange={(e) => setFormat(e.target.value as AspectRatioOption)}
            className="min-h-[40px] rounded-full border border-[#303238] bg-[#1C1E22] px-3 py-1.5 pulma-mono text-[11px] font-semibold text-[#F6F6F4] outline-none focus:border-[#FF681C]"
          >
            {FORMATS.map((f) => (
              <option key={f} value={f} className="bg-[#151619]">
                {f}
              </option>
            ))}
          </select>

          <select
            aria-label="Destino externo"
            value={platformId}
            onChange={(e) => setPlatformId(e.target.value)}
            className="min-h-[40px] rounded-full border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-[11px] font-semibold text-[#F6F6F4] outline-none focus:border-[#FF681C]"
          >
            <option value="auto" className="bg-[#151619]">
              Destino: Automático
            </option>
            {platforms.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#151619]">
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Optional Quick Shortcut Picker */}
        {shortcutDrawerOpen && (
          <div className="mt-3 space-y-2.5 rounded-2xl border border-[#303238] bg-[#1C1E22] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#F6F6F4]">
                Escolhe um atalho opcional
              </span>
              <Link to="/explorar" className="text-[11px] font-semibold text-[#FF9B28] underline underline-offset-4">
                Ver galeria ({ALL_SHORTCUTS.length})
              </Link>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                '/artdirector',
                '/conceptforge',
                '/surrealad',
                '/ue5cinematic',
                '/portalbreak',
                '/splashfreeze',
                '/filmstill',
                '/afrofuturism',
              ].map((cmd) => {
                const def = resolveShortcutCommand(cmd);
                if (!def) return null;
                const active = selectedShortcuts.includes(cmd);
                return (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => toggleShortcut(cmd)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'border-[#FF681C] bg-[#FF681C] text-[#F6F6F4]'
                        : 'border-[#303238] bg-[#151619] text-[#A4A7AD] hover:text-[#F6F6F4]'
                    }`}
                  >
                    {def.displayNamePtMz}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Action */}
        <button
          type="button"
          disabled={!canCompile || compiling}
          onClick={() => void executeCompile()}
          className="mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#FF681C] px-6 py-3 text-sm font-extrabold text-[#F6F6F4] transition hover:bg-[#ff7835] disabled:cursor-not-allowed disabled:opacity-45 pulma-ember-ring"
        >
          {compiling ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>A compilar direcção especialista…</span>
            </>
          ) : (
            <>
              <span>Gerar prompt especialista</span>
              <ArrowRight className="h-4 w-4 stroke-[2.5]" />
            </>
          )}
        </button>

        {errorMsg && (
          <div className="mt-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Single Unified Result Area */}
      {activeResult && (
        <div className="mt-6 animate-fade-up">
          <UnifiedResultPanel
            project={activeResult}
            onUpdateProject={setActiveResult}
            onRecompileWithOverrides={(ov) => executeCompile(ov)}
            recompiling={compiling}
          />
        </div>
      )}
    </div>
  );
}
