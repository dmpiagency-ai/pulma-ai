import {
  type PulmaCapabilityId,
  type VisualReferenceItem,
} from '../../src/types/pulma';
import { getModelAdapter } from './adapters/modelAdapterRegistry';
import { resolveVreRoutingDecision } from './vreRouter';
import { parseShortcutCommands } from '../../src/data/shortcutPacks/presetsAndIndex';
import { getGeminiRuntimeStatus } from './geminiRuntime';
import { loadCommercialAdSkillPack } from './knowledge/skillRegistryLoader';
import type { VreMode, VreOutputStrategy } from '../../src/schemas/visualReverseEngineeringSchema';

export interface OrchestratorRoutingInput {
  specialistId?: string;
  idea: string;
  references: VisualReferenceItem[];
  platformId?: string;
  explicitVreMode?: VreMode;
  explicitOutputStrategy?: VreOutputStrategy;
  shortcutCommands?: string[];
  hasConfirmedProductOrBrand?: boolean;
}

export interface OrchestratorRoutingDecision {
  routedCapability: PulmaCapabilityId;
  recommendedPlatformId: string;
  isVideoTask: boolean;
  reasonPtMz: string;
  loadedSkillFiles: string[];
  geminiConfigured: boolean;
  executionMode: 'deterministic_specialist_compiler' | 'gemini_live_multimodal';
  honestExecutionNoticePtMz: string;
}

const VIDEO_OR_ANIMATION_INTENT_REGEX =
  /\b(v[íi]deo|video|anima(?:r|ç[ãa]o)?|stop[- ]?motion|motion\s+graphics|storyboard|timeline|beats|image[- ]to[- ]video|text[- ]to[- ]video|clipe|clip|reel|tiktok|filme|comercial\s+de\s+\d+\s*s|argila|clay\s+animation|quadro\s+a\s+quadro)\b/i;

/**
 * Single internal specialist orchestration layer.
 * Users simply submit their idea and materials; this layer chooses the
 * appropriate installed specialist skill internally without exposing agents.
 */
export function orchestrateSpecialistCapability(
  input: OrchestratorRoutingInput,
): OrchestratorRoutingDecision {
  const geminiStatus = getGeminiRuntimeStatus();
  const refs = input.references ?? [];
  const hasVideoOrAudioAsset = refs.some(
    (r) =>
      r.mediaKind === 'video' ||
      r.mediaKind === 'audio' ||
      /\.(mp4|mov|webm|mp3|wav|m4a)$/i.test(r.name),
  );
  const requestedAdapter = input.platformId ? getModelAdapter(input.platformId) : null;
  const explicitlyVideoAdapter = requestedAdapter?.category === 'video';
  const hasInlineShortcuts = parseShortcutCommands(input.idea || '').commands.length > 0;
  const hasShortcuts = (input.shortcutCommands?.length ?? 0) > 0 || hasInlineShortcuts;

  const isVideoSpecialistId =
    input.specialistId === 'video-direction' ||
    input.specialistId === 'stop-motion' ||
    input.specialistId === 'motion-design' ||
    input.specialistId === 'cinematography';

  const isVideoIntent =
    explicitlyVideoAdapter ||
    hasVideoOrAudioAsset ||
    isVideoSpecialistId ||
    (!hasShortcuts && VIDEO_OR_ANIMATION_INTENT_REGEX.test(input.idea || ''));

  const commPack = loadCommercialAdSkillPack();
  const baseExecutionMode = geminiStatus.configured
    ? 'gemini_live_multimodal'
    : 'deterministic_specialist_compiler';

  // Route C — Animation Engineering (ANIMATE.md v2.0)
  if (isVideoIntent) {
    const recPlatform = explicitlyVideoAdapter
      ? input.platformId!
      : 'google-flow-veo';
    return {
      routedCapability: 'animation-engineering',
      recommendedPlatformId: recPlatform,
      isVideoTask: true,
      reasonPtMz:
        'Tarefa orientada a vídeo, animação, storyboard ou áudio — encaminhada para Engenharia de Animação (ANIMATE.md v2.0).',
      loadedSkillFiles: ['engenharia-reversa-visual/workflows/ANIMATE.md'],
      geminiConfigured: geminiStatus.configured,
      executionMode: baseExecutionMode,
      honestExecutionNoticePtMz: geminiStatus.configured
        ? 'API Gemini activa no servidor com instruções ANIMATE.md v2.0.'
        : 'GEMINI_API_KEY não configurada — saída compilada pelo motor especialista determinístico (ANIMATE.md v2.0), sem execução LLM live nem leitura de frames.',
    };
  }

  // Route D — Creative Shortcuts (when explicitly selected from Explore or typed as /command)
  if (hasShortcuts) {
    return {
      routedCapability: 'creative-shortcuts',
      recommendedPlatformId: input.platformId || 'nano-banana',
      isVideoTask: false,
      reasonPtMz:
        'Atalho(s) de direcção criativa seleccionado(s) — encaminhado para o motor de 8 etapas combinado com preservação factual.',
      loadedSkillFiles: [
        'src/data/shortcutPacks/*',
        ...commPack.filesLoaded.slice(0, 1),
      ],
      geminiConfigured: geminiStatus.configured,
      executionMode: baseExecutionMode,
      honestExecutionNoticePtMz: geminiStatus.configured
        ? 'API Gemini activa no servidor com regras dos atalhos seleccionados.'
        : 'GEMINI_API_KEY não configurada — prompt compilado pelo motor determinístico de 8 etapas dos atalhos criativos.',
    };
  }

  // Route A — Visual Reverse Engineering (strict 5-rule contract; never triggered by normal source_material)
  const vreDecision = resolveVreRoutingDecision({
    specialistId: input.specialistId || 'image-prompt',
    idea: input.idea,
    references: refs,
    platformId: input.platformId || 'nano-banana',
    explicitVreMode: input.explicitVreMode,
    explicitOutputStrategy: input.explicitOutputStrategy,
    hasConfirmedProductOrBrand: input.hasConfirmedProductOrBrand,
  });

  if (vreDecision.shouldUseVre && vreDecision.mode) {
    return {
      routedCapability: 'visual-reverse-engineering',
      recommendedPlatformId: input.platformId || 'nano-banana',
      isVideoTask: false,
      reasonPtMz: vreDecision.reasonPtMz,
      loadedSkillFiles: [
        '.agents/skills/engenharia-reversa-visual/SKILL.md',
        `.agents/skills/engenharia-reversa-visual/workflows/${vreDecision.mode === 'PROMPT_ONLY' ? 'RECREATE' : vreDecision.mode}.md`,
      ],
      geminiConfigured: geminiStatus.configured,
      executionMode: baseExecutionMode,
      honestExecutionNoticePtMz: geminiStatus.configured
        ? `API Gemini activa com metodologia de Engenharia Reversa Visual (${vreDecision.mode}).`
        : `GEMINI_API_KEY não configurada — análise/prompt compilado deterministicamente (${vreDecision.mode}) com base nas descrições e regras da skill.`,
    };
  }

  // Route B — Commercial Advertising Art Direction (default for products, logos, posters, price lists, services)
  return {
    routedCapability: 'commercial-ad-design',
    recommendedPlatformId: input.platformId || 'nano-banana',
    isVideoTask: false,
    reasonPtMz:
      'Direcção publicitária comercial e preservação factual — encaminhada para pulma-commercial-ad-design.',
    loadedSkillFiles: commPack.filesLoaded,
    geminiConfigured: geminiStatus.configured,
    executionMode: baseExecutionMode,
    honestExecutionNoticePtMz: geminiStatus.configured
      ? 'API Gemini activa com instruções pulma-commercial-ad-design.'
      : 'GEMINI_API_KEY não configurada — prompt e mapa de layout compilados pelo especialista determinístico (pulma-commercial-ad-design).',
  };
}
