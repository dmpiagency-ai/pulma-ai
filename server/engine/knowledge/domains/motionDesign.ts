import type { KnowledgeDomainModule } from '../types';

export const motionDesignDomain: KnowledgeDomainModule = {
  domainId: 'motion-design',
  domainName: 'Motion Design',
  version: '1.0.0',
  sourceNotice: 'Conhecimento original de planeamento de keyframes e composição motion PULMA AI.',
  applicableModes: ['motion_design', 'commercial_video', 'product_film'],
  priority: 9,
  specialistInstructions: [
    'Planear cada movimento como uma curva de animação intencional: antecipação curta, aceleração rápida, travagem sedosa e pausa de leitura.',
    'Organizar planos em profundidade Z (fundo escuro limpo, camadas intermédias translúcidas, elemento herói nítido, realces ópticos frontais).',
    'Usar transições geométricas motivadas (mask wipe por faixa de luz, match-cut de forma ou rotação alinhada ao vector de entrada).',
  ],
  technicalPrinciples: [
    'Curva de velocidade recomendada para luxo/tecnologia: cubic-bezier(0.22, 1, 0.36, 1) — arranque decidido sem ressalto infantil.',
    'Contraste rítmico: alternar secções dinâmicas de 1.0–1.5s com planos de leitura estáveis de 2.0–2.5s.',
    'Lógica de composição modular compatível com pós-produção em After Effects (manter camadas separáveis para tipografia).',
  ],
  productionConstraints: [
    'Evitar múltiplas direcções opostas simultâneas que dispersem o foco do espectador.',
    'Não gerar tipografia corrida deformável dentro da animação de IA; reservar faixas limpas para composição vectorial.',
  ],
  structuredExamples: [
    {
      scenario: 'Abertura abstracta de campanha tecnológica',
      weakApproach: 'Cool futuristic motion graphics with glowing lines moving everywhere.',
      strongApproach: 'Three Z-depth layers of matte obsidian carbon ribbons and smoked glass planes glide from lower-left to upper-right along unified curved trajectories, slow exponential deceleration into center equilibrium, thin #FF681C optical edge sweeps wiping into clean dark negative space.',
    },
  ],
  qualityRequirements: [
    'Vector de movimento, easing e transição geométrica declarados por cena.',
    'Hierarquia de camadas Z clara para eventual composição em After Effects.',
  ],
  evaluationCriteria: [
    'Cada transição liga origem, vector e destino?',
    'O ritmo preserva momentos de leitura estáveis?',
  ],
};
