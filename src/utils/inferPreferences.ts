import { getCategoryById, type CreativeCategoryId } from '../data/categories';
import { getSpecialistById } from '../data/specialists';
import type {
  AspectRatioOption,
  ExternalPlatformCapability,
  SpecialistId,
  VisualReferenceItem,
} from '../types/pulma';

export type CreativeStyleId = 'produto' | 'cinematico' | 'stopmotion' | 'editorial' | 'social';

export interface CreativeStyleOption {
  id: CreativeStyleId;
  label: string;
}

export const CREATIVE_STYLE_OPTIONS: CreativeStyleOption[] = [
  { id: 'produto', label: 'Produto comercial' },
  { id: 'cinematico', label: 'Cinematográfico' },
  { id: 'stopmotion', label: 'Stop motion' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'social', label: 'Redes sociais' },
];

export type MissingQuestion =
  | { id: 'estilo'; kind: 'chips'; label: string; options: Array<{ value: CreativeStyleId; label: string }> }
  | { id: 'material'; kind: 'chips'; label: string; options: Array<{ value: string; label: string }> }
  | { id: 'tema'; kind: 'text'; label: string; placeholder: string }
  | { id: 'preservar'; kind: 'chips'; label: string; options: Array<{ value: string; label: string }> };

export interface InferredPreferences {
  style: CreativeStyleId | null;
  specialistId: SpecialistId;
  format: AspectRatioOption;
  platformId: string;
  questions: MissingQuestion[];
}

export function detectStyleFromText(text: string): CreativeStyleId | null {
  const lower = text.toLowerCase();
  if (/stop[- ]?motion|argila|plasticina|papel|maquete/.test(lower)) return 'stopmotion';
  if (/produto|garrafa|embalagem|frasco|lan[çc]amento/.test(lower)) return 'produto';
  if (/cinemat|filme|anam[óo]rf/.test(lower)) return 'cinematico';
  if (/reels|tiktok|instagram|redes sociais|shorts/.test(lower)) return 'social';
  if (/editorial|revista/.test(lower)) return 'editorial';
  return null;
}

export function getStyleLabel(style: CreativeStyleId | null): string | null {
  if (!style) return null;
  return CREATIVE_STYLE_OPTIONS.find((s) => s.id === style)?.label ?? null;
}

export function inferPreferences(params: {
  category: CreativeCategoryId;
  idea: string;
  references: VisualReferenceItem[];
  platforms: ExternalPlatformCapability[];
  explicitSpecialist?: SpecialistId | null;
  styleOverride?: CreativeStyleId | null;
  formatParam?: AspectRatioOption | null;
  platformParam?: string | null;
}): InferredPreferences {
  const cat = getCategoryById(params.category);
  const combinedText = `${params.idea} ${params.references.map((r) => r.description).join(' ')}`.trim();

  // Style inference only applies to video & motion (asked only on video)
  const detectedStyle =
    params.styleOverride !== undefined && params.styleOverride !== null
      ? params.styleOverride
      : params.explicitSpecialist === 'stop-motion'
        ? 'stopmotion'
        : params.explicitSpecialist === 'product-advertising'
          ? 'produto'
          : params.explicitSpecialist === 'cinematography'
            ? 'cinematico'
            : detectStyleFromText(combinedText);

  let specialistId: SpecialistId;
  if (params.explicitSpecialist) {
    specialistId = params.explicitSpecialist;
  } else if (params.category === 'motion') {
    specialistId = 'motion-design';
  } else if (params.category === 'design') {
    specialistId = 'graphic-design';
  } else if (params.category === 'imagem') {
    specialistId = 'image-prompt';
  } else {
    switch (detectedStyle) {
      case 'stopmotion':
        specialistId = 'stop-motion';
        break;
      case 'produto':
        specialistId = 'product-advertising';
        break;
      case 'cinematico':
        specialistId = 'cinematography';
        break;
      default:
        specialistId = 'video-direction';
    }
  }

  let format: AspectRatioOption;
  if (
    params.formatParam &&
    ['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9'].includes(params.formatParam)
  ) {
    format = params.formatParam;
  } else if (detectedStyle === 'cinematico') {
    format = '16:9';
  } else if (detectedStyle === 'editorial' || params.category === 'design' || params.category === 'imagem') {
    format = '4:5';
  } else {
    format = '9:16';
  }

  const compatiblePlatforms = params.platforms.filter((p) => p.category === cat.platformCategory);
  let platformId = cat.recommendedPlatformId;
  if (params.platformParam && compatiblePlatforms.some((p) => p.id === params.platformParam)) {
    platformId = params.platformParam;
  } else if (!compatiblePlatforms.some((p) => p.id === platformId) && compatiblePlatforms[0]) {
    platformId = compatiblePlatforms[0].id;
  }

  // Build ONLY genuinely missing questions (max 3)
  const questions: MissingQuestion[] = [];
  const wordCount = params.idea.trim().split(/\s+/).filter(Boolean).length;

  if (params.category === 'video' && detectedStyle === null) {
    questions.push({
      id: 'estilo',
      kind: 'chips',
      label: 'Que estilo combina melhor?',
      options: CREATIVE_STYLE_OPTIONS.map((s) => ({ value: s.id, label: s.label })),
    });
  }

  if (
    detectedStyle === 'stopmotion' &&
    !/papel|argila|plasticina|madeira|cart[ãa]o|feltro/i.test(combinedText)
  ) {
    const smSpec = getSpecialistById('stop-motion');
    const matQ = smSpec.productionQuestions.find((q) => q.id === 'material');
    const opts = matQ?.options ?? [
      'Papel recortado e argila fosca',
      'Plasticina esculpida (claymation)',
      'Madeira, tecido e miniatura real',
      'Colagem mista de cartão e produto real',
    ];
    questions.push({
      id: 'material',
      kind: 'chips',
      label: 'Que materiais queres usar?',
      options: opts.map((o) => ({ value: o, label: o })),
    });
  }

  if (wordCount < 6) {
    questions.push({
      id: 'tema',
      kind: 'text',
      label: 'Qual é o produto ou tema principal?',
      placeholder: 'Ex.: Sumo de manga, perfume artesanal, sapatilhas…',
    });
  }

  if (
    params.category === 'imagem' &&
    params.references.length > 0 &&
    !/preserva|manter|rosto|produto igual/i.test(combinedText)
  ) {
    questions.push({
      id: 'preservar',
      kind: 'chips',
      label: 'O que deve ficar igual?',
      options: [
        { value: 'Rosto e identidade original', label: 'Rosto e identidade' },
        { value: 'Aparência do produto', label: 'Produto' },
        { value: 'Logótipo da marca', label: 'Logótipo' },
        { value: 'Composição existente', label: 'Composição' },
      ],
    });
  }

  return {
    style: detectedStyle,
    specialistId,
    format,
    platformId,
    questions: questions.slice(0, 3),
  };
}
