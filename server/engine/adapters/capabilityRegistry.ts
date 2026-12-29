export interface VerifiedAdapterCapabilities {
  platformId: string;
  platformName: string;
  category: 'video' | 'image';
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
    platformName: 'Google Flow / Veo',
    category: 'video',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 8,
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsStartEndFrames: true,
    supportsAudioCues: true,
    verificationNote:
      'Capacidades registadas no perfil PULMA v1.0 (clips até 8s, Ingredients/First Frame e pistas de som diegético). Confirmar sempre limites actuais da tua conta Google Flow.',
    syntaxRules: [
      'Prosa natural cinematográfica estruturada: Formato & Lente -> Sujeito Invariante -> Acção & Cadência -> Ambiente & Materiais -> Iluminação Kelvin -> Som Diegético.',
      'Re-declarar sempre o bloqueio invariante do sujeito em cada clip para independência total de contexto.',
      'Incluir instruções explícitas de Start-Frame (t=0.0s) e End-Frame (t=end) para continuidade.',
    ],
    executionSequence: [
      '1. Gerar o keyframe estático de alta nitidez no Nano Banana usando o prompt de imagem da cena.',
      '2. Anexar o keyframe como First Frame / Ingredient no Google Flow / Veo.',
      '3. Colar o prompt de animação autónomo da cena com duração configurada para o limite indicado.',
      '4. Para a cena seguinte, usar o último frame útil ou o próximo keyframe ancorado à mesma luz.',
    ],
  },
  'nano-banana': {
    platformId: 'nano-banana',
    platformName: 'Nano Banana',
    category: 'image',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsStartEndFrames: false,
    supportsAudioCues: false,
    verificationNote:
      'Perfil multi-referência para keyframes estáticos e direcção de imagem com preservação rígida de sujeito/produto.',
    syntaxRules: [
      'Separar em 8 blocos rotulados: Base Subject, Reference Image Roles, Style Direction, Composition, Camera, Lighting, Materials e Preservation Constraints.',
      'Atribuir um único papel técnico por imagem de referência para evitar mistura de traços.',
      'Gerar keyframes completamente limpos (sem motion blur nem texto alucinado).',
    ],
    executionSequence: [
      '1. Carregar primeiro a imagem do sujeito/produto como Referência A.',
      '2. Carregar referências de luz ou material apenas com os respectivos papéis isolados.',
      '3. Executar o bloco estruturado completo para fixar o keyframe-âncora da cena.',
    ],
  },
  'kling-ai': {
    platformId: 'kling-ai',
    platformName: 'Kling',
    category: 'video',
    supportedRatios: ['16:9', '9:16', '1:1'],
    maxDurationSec: 10,
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsStartEndFrames: true,
    supportsAudioCues: false,
    verificationNote:
      'Perfil orientado a trajectória física de movimento e ancoragem Start/End Frame (clips de 5s ou 10s, sem instruções de geração de áudio no prompt principal).',
    syntaxRules: [
      'Sintaxe orientada a vector: [SUBJECT LOCK] -> [MOTION TRAJECTORY] -> [CAMERA VECTOR] -> [LIGHTING & TEXTURE].',
      'Omitir instruções de som do prompt principal (plataforma não gera trilha diegética pelo mesmo campo).',
      'Usar campo negativo dedicado separado.',
    ],
    executionSequence: [
      '1. Carregar Start Frame e, se disponível, End Frame gerado externamente.',
      '2. Colar o bloco principal orientado a trajectória no campo de prompt.',
      '3. Colar as restrições negativas no campo Negative Prompt do Kling.',
    ],
  },
  'seedance': {
    platformId: 'seedance',
    platformName: 'Seedance',
    category: 'video',
    supportedRatios: ['16:9', '9:16', '1:1', '4:5'],
    maxDurationSec: 10,
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsStartEndFrames: true,
    supportsAudioCues: false,
    verificationNote:
      'Perfil configurável base para Seedance (sem flags proprietárias inventadas). Confirmar limites actuais na plataforma externa.',
    syntaxRules: [
      'Prosa natural afirmativa: preservação de sujeito -> acção física -> movimento de câmara -> luz e materiais.',
      'Manter zonas limpas para texto externo.',
    ],
    executionSequence: [
      '1. Carregar o keyframe estático de referência.',
      '2. Colar o prompt estruturado de vídeo no Seedance.',
    ],
  },
  'gpt-image': {
    platformId: 'gpt-image',
    platformName: 'GPT Image',
    category: 'image',
    supportedRatios: ['1:1', '4:5', '9:16', '16:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsStartEndFrames: false,
    supportsAudioCues: false,
    verificationNote:
      'Perfil configurável base para GPT Image (sem sintaxe proprietária inventada). Priorizar modo híbrido de texto seguro para preços e contactos.',
    syntaxRules: [
      'Descrição espacial clara em prosa natural.',
      'Reservar zonas limpas para copy exacta e logótipo original.',
    ],
    executionSequence: [
      '1. Anexar imagem do produto real como referência de preservação.',
      '2. Colar o prompt e aplicar a copy exacta em editor externo.',
    ],
  },
  'meta-ai': {
    platformId: 'meta-ai',
    platformName: 'Meta AI',
    category: 'image',
    supportedRatios: ['1:1', '4:5', '9:16', '16:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: false,
    supportsStartEndFrames: false,
    supportsAudioCues: false,
    verificationNote:
      'Perfil configurável base para Meta AI (prosa afirmativa directa sem parâmetros CLI não verificados).',
    syntaxRules: [
      'Manter descrição directa do sujeito, ambiente, luz e espaço negativo reservado.',
    ],
    executionSequence: [
      '1. Seleccionar proporção compatível no Meta AI.',
      '2. Colar o prompt completo e compor texto/logótipo externamente.',
    ],
  },
  'runway-gen3': {
    platformId: 'runway-gen3',
    platformName: 'Runway Gen-3 Alpha',
    category: 'video',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 10,
    supportsNegativePrompt: false,
    supportsKeyframeReference: true,
    supportsStartEndFrames: true,
    supportsAudioCues: false,
    verificationNote:
      'Perfil camera-first afirmativo (sem canal negativo dedicado; evitar negações no texto principal).',
    syntaxRules: [
      'Abrir o prompt directamente com o movimento e tipo de câmara.',
      'Substituir listas negativas por instruções físicas afirmativas claras.',
    ],
    executionSequence: [
      '1. Carregar keyframe de entrada como First Frame.',
      '2. Definir duração compatível (5s ou 10s) e colar o texto camera-first.',
    ],
  },
  'midjourney-v7': {
    platformId: 'midjourney-v7',
    platformName: 'Midjourney v7',
    category: 'image',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    supportsNegativePrompt: true,
    supportsKeyframeReference: true,
    supportsStartEndFrames: false,
    supportsAudioCues: false,
    verificationNote:
      'Perfil de sintaxe fotográfica densa com flags finais (`--ar`, `--no`, `--stylize`).',
    syntaxRules: [
      'Frases fotográficas compactas, sem blocos longos conversacionais.',
      'Anexar parâmetros `--ar` e `--no` estritamente no final.',
    ],
    executionSequence: [
      '1. Anexar referências de estilo/personagem no Midjourney se aplicável.',
      '2. Colar o prompt compacto mantendo os parâmetros finais.',
    ],
  },
  'flux-pro': {
    platformId: 'flux-pro',
    platformName: 'Flux 1.1 Pro',
    category: 'image',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    supportsNegativePrompt: false,
    supportsKeyframeReference: false,
    supportsStartEndFrames: false,
    supportsAudioCues: false,
    verificationNote:
      'Perfil de prosa espacial descritiva sem canal negativo dedicado.',
    syntaxRules: [
      'Descrever plano frontal, médio e fundo em linguagem natural clara.',
      'Evitar negações; afirmar explicitamente o acabamento desejado.',
    ],
    executionSequence: [
      '1. Seleccionar a proporção desejada na interface Flux.',
      '2. Colar o prompt espacial afirmativo completo.',
    ],
  },
};

export function getVerifiedCapabilities(platformId: string, fallbackName?: string, category: 'video' | 'image' = 'video'): VerifiedAdapterCapabilities {
  return (
    ADAPTER_CAPABILITY_REGISTRY[platformId] ?? {
      platformId,
      platformName: fallbackName || platformId,
      category,
      supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
      maxDurationSec: category === 'video' ? 8 : undefined,
      supportsNegativePrompt: true,
      supportsKeyframeReference: true,
      supportsStartEndFrames: false,
      supportsAudioCues: false,
      verificationNote:
        'Plataforma personalizada sem verificação prévia no registo PULMA — confirmar suporte de duração e canal negativo na ferramenta externa.',
      syntaxRules: [
        'Prompt autónomo completo com bloqueio de sujeito, óptica, iluminação e materiais.',
      ],
      executionSequence: [
        '1. Confirmar proporção suportada pela plataforma externa.',
        '2. Executar o prompt completo de forma independente.',
      ],
    }
  );
}
