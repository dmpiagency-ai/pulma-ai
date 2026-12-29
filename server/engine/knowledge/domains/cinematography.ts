import type { KnowledgeDomainModule } from '../types';

export const cinematographyDomain: KnowledgeDomainModule = {
  domainId: 'cinematography',
  domainName: 'Cinematography',
  version: '1.0.0',
  sourceNotice: 'Conhecimento original de direcção de fotografia e óptica PULMA AI.',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 9,
  specialistInstructions: [
    'Substituir termos vagos de "qualidade cinematográfica" por distância focal (mm), abertura aparente (f/T-stop), altura da câmara e tipo de suporte (tripé travado, dolly, slider, grua).',
    'Definir rácio explícito luz-chave / preenchimento (ex.: 2:1 editorial suave, 4:1 comercial modelado, 8:1 chiaroscuro dramático) e temperatura em Kelvin.',
    'Respeitar a regra do eixo de 180° e motivar sempre a direcção da luz principal a partir de uma fonte lógica.',
  ],
  technicalPrinciples: [
    'Macro 85mm–100mm f/4–f/5.6 para texturas e embalagens com compressão limpa e sem distorção.',
    'Prime esférica 35mm/50mm para equilíbrio espacial natural; anamórfica 40mm T2.0 quando se procura profundidade horizontal e flare controlado.',
    'Separação sujeito-fundo através de luz de recorte (rim light) oposta ao key light.',
  ],
  productionConstraints: [
    'Não misturar dois movimentos de câmara conflituantes no mesmo plano curto (ex.: tripé fixo + whip pan).',
    'Manter temperatura Kelvin coerente entre planos pertencentes ao mesmo ambiente.',
  ],
  structuredExamples: [
    {
      scenario: 'Iluminação comercial de frasco de vidro escuro',
      weakApproach: 'Dramatic beautiful lighting with cinematic bokeh.',
      strongApproach: '65mm prime at f/5.6, locked slider 15cm left-to-right. Key-to-fill ratio 6:1: twin vertical strip softboxes at 5200K tracing glass shoulders, warm 3200K backlight refracting amber caustics onto wet basalt, negative fill card killing front spill.',
    },
  ],
  qualityRequirements: [
    'Cada cena especifica distância focal em mm, plano/enquadramento, ângulo e movimento de câmara.',
    'Rácio ou direcção de luz descrito em todas as cenas.',
  ],
  evaluationCriteria: [
    'As instruções de câmara são fisicamente exequíveis?',
    'A temperatura de cor mantém consistência entre cenas?',
  ],
};
