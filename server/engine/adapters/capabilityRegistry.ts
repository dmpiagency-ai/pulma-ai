export interface VerifiedAdapterCapabilities {
  platformId: string;
  platformName: string;
  category: 'video' | 'image';
  officialUrl: string;
  supportedRatios: string[];
  maxDurationSec?: number;
  supportsNegativePrompt: boolean;
  supportsKeyframeReference: boolean;
  supportsStartEndFrames: boolean;
  supportsAudioCues: boolean;
  verificationNote: string;
  syntaxRules: string[];
  executionSequence: string[];
}

export const ADAPTER_CAPABILITY_REGISTRY: Record<string, VerifiedAdapterCapabilities> = {
  'google-flow-veo': {
    platformId: 'google-flow-veo',
    platformName: 'Google Flow — Veo',
    category: 'video',
    officialUrl: 'https://labs.google/fx/tools/flow',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 8,
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsStartEndFrames: true,
    supportsAudioCues: true,
    verificationNote:
      'Perfil para Google Flow — Veo (clips até 8s, First Frame/Ingredients e pistas sonoras). A disponibilidade regional e os limites dependem da conta Google Labs / AI.',
    syntaxRules: [
      'Prosa natural cinematográfica estruturada: Formato & Lente -> Sujeito Invariante -> Acção & Cadência -> Ambiente & Materiais -> Iluminação Kelvin -> Som Diegético.',
      'Re-declarar sempre o bloqueio invariante do sujeito em cada clip para independência total de contexto.',
      'Incluir instruções explícitas de Start-Frame (t=0.0s) e End-Frame (t=end) para continuidade.',
    ],
    executionSequence: [
      '1. Gerar o keyframe estático de alta nitidez no Gemini — Nano Banana usando o prompt de imagem da cena.',
      '2. Anexar o keyframe como First Frame / Ingredient no Google Flow — Veo.',
      '3. Colar o prompt de animação autónomo da cena com duração compatível.',
      '4. Para a cena seguinte, usar o último frame útil ou o próximo keyframe ancorado à mesma luz.',
    ],
  },
  'nano-banana': {
    platformId: 'nano-banana',
    platformName: 'Gemini — Nano Banana',
    category: 'image',
    officialUrl: 'https://gemini.google.com',
    supportedRatios: ['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9'],
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsStartEndFrames: false,
    supportsAudioCues: false,
    verificationNote:
      'Perfil multi-referência para Gemini — Nano Banana, focado em fotografia comercial, preservação de sujeito/produto e keyframes.',
    syntaxRules: [
      'Separar em blocos claros: Base Subject, Reference Image Roles, Style Direction, Composition, Camera, Lighting, Materials e Preservation Constraints.',
      'Atribuir um único papel técnico por imagem de referência para evitar mistura de traços.',
      'Gerar keyframes limpos sem texto alucinado.',
    ],
    executionSequence: [
      '1. Carregar primeiro a imagem do sujeito/produto como referência principal.',
      '2. Carregar referências de estilo apenas quando explicitamente pretendido.',
      '3. Colar o prompt estruturado no Gemini — Nano Banana.',
    ],
  },
  'gpt-image': {
    platformId: 'gpt-image',
    platformName: 'ChatGPT Images',
    category: 'image',
    officialUrl: 'https://chatgpt.com',
    supportedRatios: ['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsStartEndFrames: false,
    supportsAudioCues: false,
    verificationNote:
      'Perfil para ChatGPT Images orientado a prosa espacial clara, composição editorial e zonas reservadas para texto seguro.',
    syntaxRules: [
      'Descrição espacial clara em prosa natural.',
      'Reservar zonas limpas para texto e logótipo original quando necessário.',
    ],
    executionSequence: [
      '1. Anexar a imagem de origem quando houver produto ou sujeito real a preservar.',
      '2. Colar o prompt completo no ChatGPT Images.',
    ],
  },
};

export function getVerifiedCapabilities(
  platformId: string,
  _fallbackName?: string,
  category: 'video' | 'image' = 'video',
): VerifiedAdapterCapabilities {
  if (ADAPTER_CAPABILITY_REGISTRY[platformId]) {
    return ADAPTER_CAPABILITY_REGISTRY[platformId];
  }
  const lower = (platformId || '').toLowerCase();
  if (lower.includes('veo') || lower.includes('flow') || lower.includes('kling') || lower.includes('runway') || lower.includes('seedance')) {
    return ADAPTER_CAPABILITY_REGISTRY['google-flow-veo'];
  }
  if (lower.includes('gpt')) {
    return ADAPTER_CAPABILITY_REGISTRY['gpt-image'];
  }
  return category === 'video'
    ? ADAPTER_CAPABILITY_REGISTRY['google-flow-veo']
    : ADAPTER_CAPABILITY_REGISTRY['nano-banana'];
}
