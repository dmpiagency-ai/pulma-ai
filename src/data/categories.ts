import type { AspectRatioOption, SpecialistId } from '../types/pulma';

export type CreativeCategoryId = 'video' | 'design' | 'imagem' | 'motion';

export interface CreativeCategory {
  id: CreativeCategoryId;
  label: string;
  description: string;
  thumbnail: string;
  defaultSpecialistId: SpecialistId;
  platformCategory: 'video' | 'image';
  recommendedPlatformId: string;
  defaultFormat: AspectRatioOption;
}

export const CREATIVE_CATEGORIES: CreativeCategory[] = [
  {
    id: 'video',
    label: 'Vídeo',
    description: 'Cria direcções e prompts para vídeos.',
    thumbnail: '/media/spec-video.png',
    defaultSpecialistId: 'video-direction',
    platformCategory: 'video',
    recommendedPlatformId: 'google-flow-veo',
    defaultFormat: '9:16',
  },
  {
    id: 'design',
    label: 'Design',
    description: 'Transforma referências em direcções gráficas.',
    thumbnail: '/media/spec-graphic.png',
    defaultSpecialistId: 'graphic-design',
    platformCategory: 'image',
    recommendedPlatformId: 'nano-banana',
    defaultFormat: '4:5',
  },
  {
    id: 'imagem',
    label: 'Imagem',
    description: 'Cria prompts profissionais para imagens.',
    thumbnail: '/media/spec-portrait.png',
    defaultSpecialistId: 'image-prompt',
    platformCategory: 'image',
    recommendedPlatformId: 'nano-banana',
    defaultFormat: '4:5',
  },
  {
    id: 'motion',
    label: 'Motion Design',
    description: 'Planeia animações e movimentos.',
    thumbnail: '/media/spec-motion.png',
    defaultSpecialistId: 'motion-design',
    platformCategory: 'video',
    recommendedPlatformId: 'google-flow-veo',
    defaultFormat: '9:16',
  },
];

export function getCategoryById(id?: string | null): CreativeCategory {
  return CREATIVE_CATEGORIES.find((c) => c.id === id) ?? CREATIVE_CATEGORIES[0];
}

export function categoryFromSpecialist(specialistId?: string | null): CreativeCategoryId {
  switch (specialistId) {
    case 'motion-design':
      return 'motion';
    case 'graphic-design':
    case 'brand-visual-system':
      return 'design';
    case 'image-prompt':
    case 'visual-reverse-engineering':
      return 'imagem';
    case 'stop-motion':
    case 'product-advertising':
    case 'cinematography':
    case 'video-direction':
    default:
      return 'video';
  }
}
