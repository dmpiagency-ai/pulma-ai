import type { VideoDirectorMode } from '../../src/schemas/videoDirectorSchema';

export interface SpecialistEngineRecord {
  engineId: string;
  name: string;
  version: string;
  status: 'active_v1' | 'planned_specialist';
  description: string;
  mappedFrontendIds: string[];
  supportedModes: VideoDirectorMode[];
  knowledgeDomainIds: string[];
  outputSchemaVersion: string;
}

export const SPECIALIST_ENGINE_REGISTRY: SpecialistEngineRecord[] = [
  {
    engineId: 'pulma-video-director',
    name: 'PULMA VIDEO DIRECTOR',
    version: '1.0.0',
    status: 'active_v1',
    description:
      'Primeiro especialista real da PULMA AI. Direcção criativa de vídeo comercial, publicidade stop-motion, motion design, filmes de produto, cinematografia e engenharia de prompts multi-modelo.',
    mappedFrontendIds: [
      'video-direction',
      'stop-motion',
      'product-advertising',
      'motion-design',
      'cinematography',
    ],
    supportedModes: [
      'commercial_video',
      'stop_motion',
      'motion_design',
      'product_film',
      'cinematography',
    ],
    knowledgeDomainIds: [
      'commercial-advertising',
      'creative-art-direction',
      'visual-storytelling',
      'stop-motion-production',
      'cinematography',
      'motion-design',
      'storyboard-construction',
      'ai-video-prompt-engineering',
      'ai-image-prompt-engineering',
      'visual-continuity',
    ],
    outputSchemaVersion: '1.0.0',
  },
  {
    engineId: 'pulma-graphic-director',
    name: 'PULMA GRAPHIC DIRECTOR',
    version: '0.1.0-planned',
    status: 'planned_specialist',
    description: 'Especialista editorial futuro para design gráfico e sistemas de identidade (mantido actualmente como protótipo de interface).',
    mappedFrontendIds: ['graphic-design', 'brand-visual-system'],
    supportedModes: [],
    knowledgeDomainIds: ['creative-art-direction'],
    outputSchemaVersion: 'prototype',
  },
  {
    engineId: 'pulma-image-architect',
    name: 'PULMA IMAGE ARCHITECT',
    version: '0.1.0-planned',
    status: 'planned_specialist',
    description: 'Especialista futuro para edição fotográfica multi-referência isolada (mantido actualmente como protótipo de interface).',
    mappedFrontendIds: ['image-prompt'],
    supportedModes: [],
    knowledgeDomainIds: ['ai-image-prompt-engineering'],
    outputSchemaVersion: 'prototype',
  },
  {
    engineId: 'visual-reverse-engineering',
    name: 'Motor de Engenharia Reversa Visual',
    version: '2.0.0',
    status: 'active_v1',
    description:
      'Especialista activo v2.0.0 integrado à skill `.agents/skills/engenharia-reversa-visual/` com modos ANALYZE, RECREATE, ADAPT e PROMPT_ONLY, análise em 14 fases, prompts autónomos vs condicionados e auditoria pela rubrica 0–60.',
    mappedFrontendIds: ['visual-reverse-engineering'],
    supportedModes: [],
    knowledgeDomainIds: [
      'ai-image-prompt-engineering',
      'creative-art-direction',
      'commercial-advertising',
    ],
    outputSchemaVersion: '2.0.0',
  },
];

export function isVideoDirectorSpecialist(frontendSpecialistId: string): boolean {
  return SPECIALIST_ENGINE_REGISTRY[0].mappedFrontendIds.includes(frontendSpecialistId);
}

export function resolveVideoDirectorMode(
  frontendSpecialistId: string,
  intention: string,
): VideoDirectorMode {
  if (frontendSpecialistId === 'stop-motion') return 'stop_motion';
  if (frontendSpecialistId === 'motion-design') return 'motion_design';
  if (frontendSpecialistId === 'product-advertising') return 'product_film';
  if (frontendSpecialistId === 'cinematography') return 'cinematography';
  if (/stop[- ]?motion|argila|claymation|paper\s*craft|papel recortado|maquete/i.test(intention)) {
    return 'stop_motion';
  }
  if (/motion\s*design|after effects|tipografia cin[eé]tica|keyframe/i.test(intention)) {
    return 'motion_design';
  }
  return 'commercial_video';
}
