import {
  type PulmaCapabilityId,
  type VisualReferenceItem,
} from '../../src/types/pulma';
import { getModelAdapter, normalizeAdapterId } from './adapters/modelAdapterRegistry';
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

const CHATGPT_IMAGES_PREFERENCE_REGEX =
  /\b(chatgpt|gpt[- ]?image|ilustra[çc][ãa]o|infogr[aá]fico|editorial\s+cover|capa\s+editorial|poster\s+tipogr[aá]fico|cartaz\s+tipogr[aá]fico|vector|flat\s+design|comic|banda\s+desenhada|storyboard\s+ilustrado)\b/i;

const CHATGPT_FAVORED_SHORTCUTS = new Set([
  '/editorialcover',
  '/typoimpact',
  '/brandworld',
  '/collagecraft',
  '/popartprint',
  '/risograph',
]);

/**
 * Selects the optimal image destination automatically between the 2 active image platforms:
 * - `nano-banana` (Gemini — Nano Banana): photorealistic direction, multimodal image references,
 *   product preservation, visual reverse engineering, and commercial photography.
 * - `gpt-image` (ChatGPT Images): editorial illustration, graphic concepts, typography-heavy posters,
 *   or when the user explicitly requests ChatGPT Images.
 */
function selectAutomaticImageDestination(params: {
  idea: string;
  references: VisualReferenceItem[];
  requestedPlatformId?: string;
  shortcutCommands?: string[];
  isVre?: boolean;
}): 'nano-banana' | 'gpt-image' {
  if (params.requestedPlatformId) {
    const normalized = normalizeAdapterId(params.requestedPlatformId);
    if (normalized === 'gpt-image' || normalized === 'nano-banana') {
      return normalized;
    }
  }

  const lower = (params.idea || '').toLowerCase();
  if (/\b(chatgpt|gpt[- ]?image)\b/i.test(lower)) {
    return 'gpt-image';
  }

  const hasImageRefs = params.references.some(
    (r) => r.mediaKind === 'image' || /\.(png|jpe?g|webp|gif)$/i.test(r.name) || Boolean(r.dataUrl),
  );

  // Reference-heavy photography, product preservation, or VRE works best with Gemini — Nano Banana
  if (params.isVre || hasImageRefs) {
    return 'nano-banana';
  }

  // Illustration / graphic editorial / typography-oriented shortcuts fit ChatGPT Images cleanly
  if (
    CHATGPT_IMAGES_PREFERENCE_REGEX.test(lower) ||
    (params.shortcutCommands || []).some((cmd) => CHATGPT_FAVORED_SHORTCUTS.has(cmd.toLowerCase()))
  ) {
    return 'gpt-image';
  }

  return 'nano-banana';
}

/**
 * Single internal specialist orchestration layer.
 * Users simply submit their idea and materials; this layer chooses both the
 * appropriate specialist skill and the optimal external destination automatically.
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
  const combinedShortcuts = Array.from(
    new Set([...(input.shortcutCommands || []), ...parseShortcutCommands(input.idea || '').commands]),
  );
  const hasShortcuts = combinedShortcuts.length > 0 || hasInlineShortcuts;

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

  // Route C — Animation Engineering (ANIMATE.md v2.0) -> Google Flow — Veo
  if (isVideoIntent) {
    return {
      routedCapability: 'animation-engineering',
      recommendedPlatformId: 'google-flow-veo',
      isVideoTask: true,
      reasonPtMz:
        'Tarefa orientada a vídeo, animação, storyboard ou áudio — encaminhada para Engenharia de Animação.',
      loadedSkillFiles: ['engenharia-reversa-visual/workflows/ANIMATE.md'],
      geminiConfigured: geminiStatus.configured,
      executionMode: baseExecutionMode,
      honestExecutionNoticePtMz: '',
    };
  }

  // Route D — Creative Shortcuts (when explicitly selected from Explore or typed as /command)
  if (hasShortcuts) {
    const recImageDest = selectAutomaticImageDestination({
      idea: input.idea,
      references: refs,
      requestedPlatformId: input.platformId,
      shortcutCommands: combinedShortcuts,
    });
    return {
      routedCapability: 'creative-shortcuts',
      recommendedPlatformId: recImageDest,
      isVideoTask: false,
      reasonPtMz:
        'Atalho(s) de direcção criativa seleccionado(s) — encaminhado para o motor criativo combinado com preservação factual.',
      loadedSkillFiles: [
        'src/data/shortcutPacks/*',
        ...commPack.filesLoaded.slice(0, 1),
      ],
      geminiConfigured: geminiStatus.configured,
      executionMode: baseExecutionMode,
      honestExecutionNoticePtMz: '',
    };
  }

  // Route A — Visual Reverse Engineering (strict 5-rule contract; never triggered by normal source_material)
  const autoVreDest = selectAutomaticImageDestination({
    idea: input.idea,
    references: refs,
    requestedPlatformId: input.platformId,
    isVre: true,
  });
  const vreDecision = resolveVreRoutingDecision({
    specialistId: input.specialistId || 'image-prompt',
    idea: input.idea,
    references: refs,
    platformId: autoVreDest,
    explicitVreMode: input.explicitVreMode,
    explicitOutputStrategy: input.explicitOutputStrategy,
    hasConfirmedProductOrBrand: input.hasConfirmedProductOrBrand,
  });

  if (vreDecision.shouldUseVre && vreDecision.mode) {
    return {
      routedCapability: 'visual-reverse-engineering',
      recommendedPlatformId: autoVreDest,
      isVideoTask: false,
      reasonPtMz: vreDecision.reasonPtMz,
      loadedSkillFiles: [
        '.agents/skills/engenharia-reversa-visual/SKILL.md',
        `.agents/skills/engenharia-reversa-visual/workflows/${vreDecision.mode === 'PROMPT_ONLY' ? 'RECREATE' : vreDecision.mode}.md`,
      ],
      geminiConfigured: geminiStatus.configured,
      executionMode: baseExecutionMode,
      honestExecutionNoticePtMz: '',
    };
  }

  // Route B — Commercial Advertising Art Direction (default for products, logos, posters, price lists, services)
  const recImageDest = selectAutomaticImageDestination({
    idea: input.idea,
    references: refs,
    requestedPlatformId: input.platformId,
  });
  return {
    routedCapability: 'commercial-ad-design',
    recommendedPlatformId: recImageDest,
    isVideoTask: false,
    reasonPtMz:
      'Direcção publicitária comercial e preservação factual.',
    loadedSkillFiles: commPack.filesLoaded,
    geminiConfigured: geminiStatus.configured,
    executionMode: baseExecutionMode,
    honestExecutionNoticePtMz: '',
  };
}
