import type { KnowledgeDomainModule } from '../types';

export const visualStorytellingDomain: KnowledgeDomainModule = {
  domainId: 'visual-storytelling',
  domainName: 'Visual Storytelling',
  version: '1.0.0',
  sourceNotice: 'Conhecimento original interno de narrativa visual PULMA AI.',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 8,
  specialistInstructions: [
    'Estruturar a sequência em relações visuais de causa e efeito (uma acção física na Cena N provoca ou revela a composição da Cena N+1).',
    'Construir progressão de escala: alternar intimidade macro com clareza espacial de conjunto.',
    'Estabelecer um motivo visual recorrente (forma, cor, gesto ou textura) que unifique toda a campanha.',
  ],
  technicalPrinciples: [
    'Arco de 3 a 4 actos para peças curtas (12s–24s): Estabelecimento -> Transformação/Prova -> Clímax Herói -> Resolução.',
    'Economia narrativa: um único beat emocional ou físico claro por clip de vídeo.',
    'Silêncio e pausa criam contraste de impacto antes da revelação principal.',
  ],
  productionConstraints: [
    'Não sobrecarregar um clip de 4–6 segundos com múltiplas mudanças de local ou enredos paralelos.',
    'Cada cena deve herdar contexto lógico e emocional da cena anterior.',
  ],
  structuredExamples: [
    {
      scenario: 'Transição narrativa entre origem do ingrediente e produto final',
      weakApproach: 'Cena 1 mostra fruta; Cena 2 mostra uma cidade; Cena 3 mostra uma garrafa.',
      strongApproach: 'Cena 1 revela fatias de manga esculpidas a formar um arco circular; Cena 2 converge esses volumes para a silhueta exacta da garrafa; Cena 3 abre as camadas revelando a garrafa real gelada.',
    },
  ],
  qualityRequirements: [
    'Propósito narrativo único e explícito por cena.',
    'Lógica clara de ligação entre cenas consecutivas.',
  ],
  evaluationCriteria: [
    'As cenas formam uma progressão coerente do mesmo projecto?',
    'O clímax visual coincide com o sujeito/produto principal?',
  ],
};
