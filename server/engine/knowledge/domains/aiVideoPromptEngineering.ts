import type { KnowledgeDomainModule } from '../types';

export const aiVideoPromptEngineeringDomain: KnowledgeDomainModule = {
  domainId: 'ai-video-prompt-engineering',
  domainName: 'AI Video Prompt Engineering',
  version: '1.0.0',
  sourceNotice: 'Pesquisa e regras internas de engenharia de prompts de vídeo PULMA AI.',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 10,
  specialistInstructions: [
    'Escrever cada prompt de cena como uma unidade 100% autónoma e independente: nunca depender de contexto conversacional anterior ("same as previous scene", "as mentioned above").',
    'Separar claramente instrução de imagem keyframe, instrução de animação de vídeo, estado de start-frame (`t=0.0s`), estado de end-frame (`t=end`) e requisitos de continuidade.',
    'Preferir verbos físicos precisos ("unfolds sequentially", "condenses and glides downward", "rotates 15 degrees clockwise") em vez de adjectivos vagos ("amazing", "epic", "stunning").',
  ],
  technicalPrinciples: [
    'Ordem óptima para modelos orientados a cinema (Google Flow / Veo): Formato & Lente -> Sujeito Invariante -> Acção Física & Cadência -> Ambiente & Materiais -> Iluminação Kelvin -> Som Diegético.',
    'Ordem óptima para modelos orientados a trajectória (Kling): Bloqueio do Sujeito -> Trajectória de Movimento -> Vector de Câmara -> Iluminação & Textura -> Canal Negativo separado.',
    'Ancorar a geometria inicial e final reduz alucinações espaciais e facilita encadeamento em edição.',
  ],
  productionConstraints: [
    'Nunca reutilizar texto idêntico sem adaptação sintáctica entre modelos com capacidades distintas.',
    'Nunca referir instruções de som a modelos que não suportam geração de áudio integrada.',
  ],
  structuredExamples: [
    {
      scenario: 'Prompt autónomo de vídeo para Cena 02',
      weakApproach: 'Continue from Scene 1 and zoom into the bottle in a cool cinematic way.',
      strongApproach: 'Vertical 9:16 4-second studio commercial shot on 85mm macro f/4. Subject Lock: faceted amber glass bottle with brushed matte black cap, identical label-free front panel. Start frame (t=0s): bottle centered on wet basalt slate framed by dark background haze. Action: single precision slow dolly-in pushes 12cm forward while one cold condensation droplet slides straight down the right glass bevel. End frame (t=4s): tight heroic framing holding steady. Constant 3200K warm rim light (#FF681C).',
    },
  ],
  qualityRequirements: [
    'Prompt compilado totalmente independente de histórico anterior.',
    'Instruções de Start Frame e End Frame presentes em todas as cenas de vídeo.',
  ],
  evaluationCriteria: [
    'O prompt funcionaria se colado isoladamente numa janela nova do modelo externo?',
    'Há ausência total de buzzwords vazios?',
  ],
};
