import type { KnowledgeDomainModule } from '../types';

export const visualContinuityDomain: KnowledgeDomainModule = {
  domainId: 'visual-continuity',
  domainName: 'Visual Continuity',
  version: '1.0.0',
  sourceNotice: 'Sistema original de continuidade multi-cena PULMA AI.',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 10,
  specialistInstructions: [
    'Redigir um documento mestre (`GlobalContinuityDoc`) antes de escrever a primeira cena e replicar os seus tokens invariantes em todas as cenas.',
    'Trancar temperatura de cor (Kelvin), direcção da luz-chave, superfície/horizonte do cenário, identidade/embalagem do sujeito e assinatura de lente.',
    'Recomendar sempre encadeamento por keyframe / start-frame no fluxo externo, informando com transparência que modelos de IA externos não garantem determinismo absoluto entre clips.',
  ],
  technicalPrinciples: [
    'Invariantes de continuidade devem repetir os mesmos termos exactos (ex.: "dark volcanic slate tabletop", "3200K tungsten key at 45° left") em todas as cenas.',
    'Para continuidade de personagem em múltiplas cenas, listar traços imutáveis (estrutura facial, penteado, tom de pele, figurino exacto, acessórios) em cada prompt autónomo.',
    'Alinhar a posição do sujeito no `endFrame` da Cena N com a abertura lógica do `startFrame` da Cena N+1.',
  ],
  productionConstraints: [
    'Proibir afirmações falsas de que dois modelos externos diferentes produzirão frames pixel-idênticos.',
    'Bloquear mudanças inexplicadas de figurino, estação do dia, escala ou material entre planos da mesma sequência.',
  ],
  structuredExamples: [
    {
      scenario: 'Continuidade de personagem em 3 cenas comerciais',
      weakApproach: 'Scene 1: young woman walking. Scene 2: she smiles in a café. Scene 3: close-up.',
      strongApproach: 'Global Lock replicated in all 3 prompts: "Same East African woman, late 20s, short natural coiled hair, wearing matte terracotta linen jacket (#FF681C accent) over charcoal crewneck, small brushed brass hoop earrings, soft 4300K side window key light from camera left."',
    },
  ],
  qualityRequirements: [
    'GlobalContinuityDoc completo com todos os 9 campos.',
    'Regras de continuidade presentes em 100% das cenas.',
  ],
  evaluationCriteria: [
    'Os tokens de luz, paleta e sujeito repetem-se de forma consistente?',
    'A nota de realismo cross-model é honesta?',
  ],
};
