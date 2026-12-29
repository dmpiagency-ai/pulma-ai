import type { ExternalPlatformCapability } from '../types/pulma';

export type ActiveDestinationId = 'nano-banana' | 'gpt-image' | 'google-flow-veo';

export const ACTIVE_DESTINATION_IDS: ActiveDestinationId[] = [
  'nano-banana',
  'gpt-image',
  'google-flow-veo',
];

/**
 * Centralized catalogue of the ONLY 3 active, verified external destinations.
 * Keep this list easy to update as platform availability in Mozambique evolves.
 */
export const DEFAULT_PLATFORMS: ExternalPlatformCapability[] = [
  {
    id: 'nano-banana',
    name: 'Gemini — Nano Banana',
    category: 'image',
    vendor: 'Google',
    officialUrl: 'https://gemini.google.com',
    availabilityNotePtMz:
      'Acesso via Google Gemini. A disponibilidade e os limites de geração de imagem podem variar conforme o plano e a elegibilidade da conta em Moçambique.',
    supportedRatios: ['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9'],
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism:
      'Preservação de sujeito/produto guiada por referências visuais e papéis explícitos por anexo.',
    promptSyntaxStyle:
      'Briefing visual estruturado: sujeito, preservação, composição, câmara, luz e materiais.',
    notes:
      'Ideal para fotos de produtos, campanhas e edições a partir das tuas imagens.',
  },
  {
    id: 'gpt-image',
    name: 'ChatGPT Images',
    category: 'image',
    vendor: 'OpenAI',
    officialUrl: 'https://chatgpt.com',
    availabilityNotePtMz:
      'Acesso via ChatGPT. A geração de imagens e respectivos limites dependem do plano activo da tua conta.',
    supportedRatios: ['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism:
      'Descrição espacial clara em linguagem natural com reserva de zonas limpas para texto e logótipo.',
    promptSyntaxStyle:
      'Prosa descritiva natural com planos de profundidade, iluminação e hierarquia visual claros.',
    notes:
      'Ideal para cartazes, ideias criativas, anúncios e ilustrações.',
  },
  {
    id: 'google-flow-veo',
    name: 'Google Flow — Veo',
    category: 'video',
    vendor: 'Google',
    officialUrl: 'https://labs.google/fx/tools/flow',
    availabilityNotePtMz:
      'Acesso sujeito à disponibilidade regional e elegibilidade da conta Google Labs / AI em Moçambique.',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 8,
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism:
      'First Frame / referências visuais consistentes com bloqueio de sujeito e iluminação entre planos.',
    promptSyntaxStyle:
      'Linguagem cinematográfica natural com câmara, acção física, iluminação e pistas sonoras.',
    notes:
      'Ideal para vídeos comerciais, animações e cenas com som.',
  },
];

const LEGACY_DESTINATION_MAP: Record<string, ActiveDestinationId> = {
  'nano-banana': 'nano-banana',
  'gpt-image': 'gpt-image',
  'google-flow-veo': 'google-flow-veo',
  'kling-ai': 'google-flow-veo',
  seedance: 'google-flow-veo',
  'runway-gen3': 'google-flow-veo',
  runway: 'google-flow-veo',
  'midjourney-v7': 'nano-banana',
  'flux-pro': 'nano-banana',
  'meta-ai': 'nano-banana',
};

export function normalizeDestinationId(id?: string | null): ActiveDestinationId {
  if (!id) return 'nano-banana';
  return LEGACY_DESTINATION_MAP[id.trim().toLowerCase()] ?? 'nano-banana';
}

export function loadPlatformRegistry(): ExternalPlatformCapability[] {
  return DEFAULT_PLATFORMS;
}

export function savePlatformRegistry(_platforms: ExternalPlatformCapability[]): void {
  // Official catalogue is centrally managed to keep only verified destinations active.
}

export function getPlatformById(
  platforms: ExternalPlatformCapability[],
  id: string,
): ExternalPlatformCapability {
  const normalized = normalizeDestinationId(id);
  return (
    platforms.find((p) => p.id === normalized) ??
    DEFAULT_PLATFORMS.find((p) => p.id === normalized) ??
    DEFAULT_PLATFORMS[0]
  );
}

export function formatFriendlyDestinationLabel(rawNameOrId?: string | null): string {
  if (!rawNameOrId) return 'Gemini — Nano Banana';
  const lower = rawNameOrId.trim().toLowerCase();
  if (lower.includes('template')) return 'Explorar';
  if (lower.includes('veo') || lower.includes('flow') || lower.includes('kling') || lower.includes('runway') || lower.includes('seedance')) {
    return 'Google Flow — Veo';
  }
  if (lower.includes('gpt') || lower.includes('chatgpt')) {
    return 'ChatGPT Images';
  }
  if (lower.includes('nano') || lower.includes('gemini') || lower.includes('midjourney') || lower.includes('flux') || lower.includes('meta')) {
    return 'Gemini — Nano Banana';
  }
  const byId = LEGACY_DESTINATION_MAP[lower];
  if (byId) {
    return DEFAULT_PLATFORMS.find((p) => p.id === byId)?.name || 'Gemini — Nano Banana';
  }
  return rawNameOrId;
}
