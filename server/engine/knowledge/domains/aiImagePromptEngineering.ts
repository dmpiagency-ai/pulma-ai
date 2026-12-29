import type { KnowledgeDomainModule } from '../types';

export const aiImagePromptEngineeringDomain: KnowledgeDomainModule = {
  domainId: 'ai-image-prompt-engineering',
  domainName: 'AI Image Prompt Engineering',
  version: '1.0.0',
  sourceNotice: 'Metodologia original de engenharia de prompts de imagem e keyframes PULMA AI.',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 9,
  specialistInstructions: [
    'Tratar cada imagem de referência como um papel técnico isolado (ex.: Referência A = identidade do sujeito; Referência B = direcção de luz; Referência C = materiais).',
    'Separar rigorosamente os 8 blocos: sujeito base, papel das referências, estilo, composição, câmara, iluminação, materiais e restrições de preservação.',
    'Construir keyframes estáticos livres de motion blur excessivo para servirem como primeira frame de alta nitidez nos modelos de vídeo.',
  ],
  technicalPrinciples: [
    'Descrever plano frontal, médio e fundo explicitamente para controlar profundidade e separação espacial.',
    'Especificar micro-texturas reais (poros da pele, grão de papel 300g, condensação gelada, basalto poroso) para evitar acabamento plástico.',
    'Mapear regras negativas apenas em plataformas que suportem canal negativo; noutras plataformas, reforçar formulações afirmativas.',
  ],
  productionConstraints: [
    'Nunca instruir cópia literal de composição de referência quando o utilizador pediu direcção original.',
    'Proteger identidade facial, proporções e geometria de produto com cláusulas explícitas de preservação.',
  ],
  structuredExamples: [
    {
      scenario: 'Keyframe base no Nano Banana',
      weakApproach: 'Use my images and make a super realistic luxury photo.',
      strongApproach: 'BASE SUBJECT: Preserve exact faceted amber flacon proportions and brushed black cylindrical cap from Reference A. REFERENCE ROLES: Reference A governs strictly bottle geometry; Reference B guides warm #FF681C edge-lighting mood only. COMPOSITION: 9:16 vertical, lower-center anchor with 35% dark unobstructed upper space. CAMERA: 85mm prime f/4. MATERIALS: Thick amber glass, wet dark basalt slab. CONSTRAINTS: Zero text, zero warped cap, zero glossy plastic.',
    },
  ],
  qualityRequirements: [
    'Todos os 8 blocos técnicos presentes em cada prompt de imagem keyframe.',
    'Cláusula explícita de preservação sempre que existe sujeito ou produto de referência.',
  ],
  evaluationCriteria: [
    'Cada imagem de referência tem um papel claro sem conflito?',
    'A luz e os materiais são concretos?',
  ],
};
