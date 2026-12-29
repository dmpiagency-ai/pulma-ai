import type { ExternalPlatformCapability } from '../types/pulma';

export const DEFAULT_PLATFORMS: ExternalPlatformCapability[] = [
  {
    id: 'google-flow-veo',
    name: 'Google Flow / Veo',
    category: 'video',
    vendor: 'Google',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 8,
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism: 'Frames de referência (Ingredients / First Frame) + descrição consistente de sujeito e luz entre clips.',
    promptSyntaxStyle: 'Linguagem natural cinematográfica com câmara, acção física, iluminação e pistas de som ambiente.',
    notes: 'Ideal para storytelling comercial, stop-motion controlado e direcção de som integrada por plano.',
  },
  {
    id: 'kling-ai',
    name: 'Kling',
    category: 'video',
    vendor: 'Kuaishou',
    supportedRatios: ['16:9', '9:16', '1:1'],
    maxDurationSec: 10,
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism: 'Imagem inicial/final (Start & End Frame) + trajectória clara de movimento.',
    promptSyntaxStyle: 'Estrutura directa: sujeito -> acção principal -> trajectória de câmara -> iluminação e textura.',
    notes: 'Excelente estabilidade física em macro de produto e movimentos suaves de câmara em 5s ou 10s.',
  },
  {
    id: 'seedance',
    name: 'Seedance',
    category: 'video',
    vendor: 'ByteDance / Seed',
    supportedRatios: ['16:9', '9:16', '1:1', '4:5'],
    maxDurationSec: 10,
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism: 'Ancoragem por keyframe inicial e preservação explícita do sujeito.',
    promptSyntaxStyle: 'Prosa natural configurável (aguarda template definitivo do proprietário).',
    notes: 'Adaptador independente preparado no registo PULMA sem sintaxe não verificada.',
  },
  {
    id: 'runway-gen3',
    name: 'Runway Gen-3 Alpha',
    category: 'video',
    vendor: 'Runway',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 10,
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism: 'Ancoragem por keyframe inicial e controlo explícito de movimento de câmara.',
    promptSyntaxStyle: 'Abrir com o movimento de câmara, seguido de cena, textura óptica e evolução temporal.',
    notes: 'Não depende de campo negativo longo; priorizar descrições afirmativas precisas.',
  },
  {
    id: 'nano-banana',
    name: 'Nano Banana',
    category: 'image',
    vendor: 'Google / Studio',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism: 'Atribuição explícita de papéis por imagem de referência e preservação de identidade/produto.',
    promptSyntaxStyle: 'Arquitectura técnica por blocos: preservação, alterações exigidas, luz, câmara e materiais.',
    notes: 'Recomendado para edição guiada por referências, fotografia de produto e keyframes para vídeo.',
  },
  {
    id: 'gpt-image',
    name: 'GPT Image',
    category: 'image',
    vendor: 'OpenAI',
    supportedRatios: ['1:1', '4:5', '9:16', '16:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism: 'Preservação descritiva do produto e zonas reservadas para tipografia segura.',
    promptSyntaxStyle: 'Prosa espacial clara configurável (aguarda template definitivo do proprietário).',
    notes: 'Adaptador independente preparado para campanhas comerciais em modo híbrido de texto.',
  },
  {
    id: 'meta-ai',
    name: 'Meta AI',
    category: 'image',
    vendor: 'Meta',
    supportedRatios: ['1:1', '4:5', '9:16', '16:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: false,
    supportsCameraSyntax: true,
    continuityMechanism: 'Descrição afirmativa directa de sujeito, luz e espaço negativo.',
    promptSyntaxStyle: 'Linguagem natural afirmativa configurável sem parâmetros proprietários inventados.',
    notes: 'Adaptador independente preparado no registo PULMA.',
  },
  {
    id: 'midjourney-v7',
    name: 'Midjourney v7',
    category: 'image',
    vendor: 'Midjourney',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsCameraSyntax: true,
    continuityMechanism: 'Referência de estilo e personagem por URL + consistência de descritores ópticos.',
    promptSyntaxStyle: 'Frases fotográficas densas e concisas com parâmetros finais (--ar, --no, --stylize).',
    notes: 'Evitar instruções longas de edição conversacional; privilegiar linguagem óptica e material.',
  },
  {
    id: 'flux-pro',
    name: 'Flux 1.1 Pro',
    category: 'image',
    vendor: 'Black Forest Labs',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: false,
    supportsCameraSyntax: true,
    continuityMechanism: 'Descrição espacial e material exacta e repetível em cada geração.',
    promptSyntaxStyle: 'Prosa natural detalhada com posicionamento espacial, tipografia literal e superfícies reais.',
    notes: 'Forte fidelidade em composição editorial e texturas de impressão física.',
  },
];

const STORAGE_KEY = 'pulma_platform_registry_v1';

type SimpleStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

function getSafeStorage(): SimpleStorage | undefined {
  return (globalThis as { localStorage?: SimpleStorage }).localStorage;
}

export function loadPlatformRegistry(): ExternalPlatformCapability[] {
  const storage = getSafeStorage();
  if (!storage) return DEFAULT_PLATFORMS;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PLATFORMS;
    const parsed = JSON.parse(raw) as ExternalPlatformCapability[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PLATFORMS;
    const existingIds = new Set(parsed.map((p) => p.id));
    const missingDefaults = DEFAULT_PLATFORMS.filter((d) => !existingIds.has(d.id));
    return missingDefaults.length > 0 ? [...parsed, ...missingDefaults] : parsed;
  } catch {
    return DEFAULT_PLATFORMS;
  }
}

export function savePlatformRegistry(platforms: ExternalPlatformCapability[]): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(platforms));
  } catch {
    // Ignore storage quota errors
  }
}

export function getPlatformById(
  platforms: ExternalPlatformCapability[],
  id: string,
): ExternalPlatformCapability {
  return platforms.find((p) => p.id === id) ?? platforms[0] ?? DEFAULT_PLATFORMS[0];
}
