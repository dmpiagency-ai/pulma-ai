import type { KnowledgeDomainModule } from '../types';

export const creativeArtDirectionDomain: KnowledgeDomainModule = {
  domainId: 'creative-art-direction',
  domainName: 'Creative Art Direction',
  version: '1.0.0',
  sourceNotice: 'Conhecimento original interno de direcção de arte PULMA AI (sem scraping externo).',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 9,
  specialistInstructions: [
    'Definir uma assinatura visual por subtração: escolher no máximo 1 base neutra dominante, 1 tom secundário de apoio e 1 cor de acento funcional.',
    'Especificar honestidade material: indicar rugosidade, acabamento fosco/acetinado, porosidade ou reflectância de cada superfície visível.',
    'Extrair apenas princípios estruturais das referências carregadas, reinterpretando-os para o produto e contexto cultural originais do utilizador.',
  ],
  technicalPrinciples: [
    'Regra de contraste 60-30-10 aplicada a cenografia, iluminação e adereços para preservar leitura imediata em ecrãs móveis.',
    'Equilíbrio figura-fundo: o sujeito principal deve separar-se do cenário por luminância, temperatura de cor ou nitidez óptica.',
    'Cenografia disciplinada: cada objecto em quadro reforça a história da marca ou sai do enquadramento.',
  ],
  productionConstraints: [
    'Proibir misturas incoerentes de acabamentos (ex.: plástico digital brilhante em universo descrito como artesanal fosco).',
    'Manter unidade de textura e desgaste entre cenário, base e adereços.',
  ],
  structuredExamples: [
    {
      scenario: 'Direcção de arte para perfumaria contemporânea',
      weakApproach: 'Fundo luxuoso e elegante com brilho incrível e atmosfera moderna.',
      strongApproach: 'Base em pedra basáltica negra húmida (fosca, micro-porosidade visível), vidro âmbar espesso refratando cáusticas quentes #FF9B28 e ausência total de elementos decorativos supérfluos.',
    },
  ],
  qualityRequirements: [
    'Paleta cromática expressa com códigos HEX e função espacial clara.',
    'Descrição concreta de pelo menos dois materiais físicos reais.',
  ],
  evaluationCriteria: [
    'A direcção de arte evita adjectivos genéricos?',
    'A relação figura-fundo é descrita tecnicamente?',
  ],
};
