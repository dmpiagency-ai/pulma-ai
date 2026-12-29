import type { KnowledgeDomainModule } from '../types';

export const stopMotionProductionDomain: KnowledgeDomainModule = {
  domainId: 'stop-motion-production',
  domainName: 'Stop-Motion Production',
  version: '1.0.0',
  sourceNotice: 'Metodologia original de produção stop-motion e animação artesanal PULMA AI.',
  applicableModes: ['stop_motion'],
  priority: 10,
  specialistInstructions: [
    'Tratar stop-motion como filmagem física quadro a quadro em miniatura — nunca apenas anexar as palavras "stop motion" a um prompt genérico.',
    'Definir obrigatoriamente os 8 pilares físicos: materiais, ambiente físico, movimento de objectos, comportamento frame a frame, estabilidade de câmara, consistência de luz, ritmo de animação e lógica de transição.',
    'Explicitar imperfeições tácteis genuínas: micro-marcas de dedos na plasticina/argila, fibra recortada no papel algodão, vinco de dobragem e sombras de contacto assentadas na base.',
  ],
  technicalPrinciples: [
    'Cadência real de estúdio: 12fps (animação em twos a 24fps) para charme artesanal táctil ou 15fps controlado para publicidade comercial polida.',
    'Princípios físicos de animação quadro a quadro: antecipação discreta, aceleração por espaçamento desigual (ease-in/ease-out em passos), pequenos saltos de objecto-substituição (object replacement) e holds deliberados de 4–8 frames.',
    'Escala de maquete tabletop (ex.: 1:3 ou 1:4) com abertura óptica controlada (f/4–f/5.6) para preservar sensação de objecto real em estúdio sem parecer render CGI.',
    'Iluminação física travada em DMX/LED constante para impedir flicker entre exposições, preservando sombras de contacto rígidas sobre a base.',
  ],
  productionConstraints: [
    'PROIBIDO: "60fps smooth", "optical flow interpolation", "CGI liquid morphing", "ultra-glossy plastic sheen", "floating ungrounded shadows".',
    'Exigir tripé travado ou motion-control rígido de baixa amplitude (sem câmara na mão trepidante).',
    'Ancorar todo o elemento animado à superfície por contacto físico ou rigging invisível especificado.',
  ],
  structuredExamples: [
    {
      scenario: 'Animação de papel recortado e argila para marca de sumos',
      weakApproach: 'Stop motion video of mango juice bottle, smooth cinematic 4k movement.',
      strongApproach: 'Authentic 12fps stepped stop-motion tabletop shoot (1:3 miniature scale): hand-sculpted matte terracotta clay mango slices with subtle thumbprint grooves and 300gsm cut-paper foliage unfold frame-by-frame with crisp ease-in holds on dark natural slate. Locked studio tripod, zero optical-flow blur, constant 3200K flicker-free tungsten side key casting grounded contact shadows.',
    },
  ],
  qualityRequirements: [
    'Todos os 8 campos de `StopMotionSpecification` preenchidos com detalhe físico mensurável.',
    'Zero contradições com fluidez digital 60fps ou motion blur cinematográfico excessivo.',
  ],
  evaluationCriteria: [
    'Os materiais especificam gramagem, acabamento e textura táctil?',
    'O comportamento frame-a-frame distingue cadência discreta de movimento fluido digital?',
    'A consistência de luz e sombras de contacto está explicitamente protegida?',
  ],
};
