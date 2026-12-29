import type { KnowledgeDomainModule } from '../types';

export const storyboardConstructionDomain: KnowledgeDomainModule = {
  domainId: 'storyboard-construction',
  domainName: 'Storyboard Construction',
  version: '1.0.0',
  sourceNotice: 'Metodologia original de construção de storyboard comercial PULMA AI.',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 10,
  specialistInstructions: [
    'Garantir que cada cena preencha rigorosamente os 18 campos técnicos de produção: ID, número, título, propósito, duração, ambiente, sujeito, acção, composição, escala de plano, ângulo, movimento, lente, luz, materiais, método de animação, transição, continuidade e som.',
    'Variar escala de plano entre cenas consecutivas (ex.: Macro -> Médio Curto -> Médio Herói -> Aberto Equilibrado) para evitar cortes repetitivos ou jump-cuts acidentais.',
    'Dividir a duração total estritamente dentro do limite máximo verificado por clip do modelo externo alvo.',
  ],
  technicalPrinciples: [
    'Regra dos 30°: ao cortar entre dois planos do mesmo sujeito, alterar ângulo ou distância focal o suficiente para justificar o corte.',
    'Cortes em acção (cut-on-action) aumentam fluidez perceptual entre gerações de vídeo independentes.',
    'Cada cena deve indicar explicitamente o estado inicial (start frame) e estado final (end frame).',
  ],
  productionConstraints: [
    'Nunca ultrapassar `maxDurationSec` da plataforma externa alvo numa única cena.',
    'Todas as cenas pertencem ao mesmo projecto e partilham o mesmo `GlobalContinuityDoc`.',
  ],
  structuredExamples: [
    {
      scenario: 'Sequência de 16s no Google Flow / Veo (máx. 8s/clip)',
      weakApproach: 'Uma única cena de 16 segundos com 5 acções diferentes.',
      strongApproach: '4 cenas de 4.0s cada: Cena 01 (Macro gancho), Cena 02 (Médio curto prova material), Cena 03 (Herói frontal), Cena 04 (Aberto packshot com zona limpa).',
    },
  ],
  qualityRequirements: [
    'Zero campos em branco em qualquer cena.',
    'Soma coerente de durações e progressão clara de escalas de plano.',
  ],
  evaluationCriteria: [
    'Todas as cenas respeitam a duração máxima da plataforma?',
    'A progressão de planos evita monotonia visual?',
  ],
};
