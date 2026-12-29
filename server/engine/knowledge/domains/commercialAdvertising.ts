import type { KnowledgeDomainModule } from '../types';

export const commercialAdvertisingDomain: KnowledgeDomainModule = {
  domainId: 'commercial-advertising',
  domainName: 'Commercial Advertising',
  version: '1.0.0',
  sourceNotice: 'Conhecimento original interno de direcção publicitária PULMA AI (sem scraping externo).',
  applicableModes: ['commercial_video', 'stop_motion', 'motion_design', 'product_film', 'cinematography'],
  priority: 10,
  specialistInstructions: [
    'Abrir os primeiros 2 segundos com um gancho visual físico e mensurável (entrada de luz, revelação de textura ou gesto inesperado).',
    'Traduzir cada benefício comercial do produto em prova visual observável em vez de adjectivos promocionais abstractos.',
    'Reservar o plano final com 30%–38% de espaço negativo limpo para sobreposição tipográfica de marca e CTA na pós-produção.',
  ],
  technicalPrinciples: [
    'Ritmo comercial AIDA em micro-formato: Atenção (0–25%), Interesse/Prova táctil (25–55%), Desejo/Herói (55–80%), Assinatura/Acção (80–100%).',
    'O produto ou sujeito herói deve atingir máxima legibilidade geométrica durante pelo menos 2.5 segundos consecutivos.',
    'Cada corte deve justificar retenção narrativa: eliminar planos de preenchimento sem função comercial.',
  ],
  productionConstraints: [
    'Nunca embutir texto longo, preços ou logótipos complexos directamente na geração de vídeo de IA.',
    'Garantir coerência de posição e escala da embalagem entre o plano de prova e o packshot final.',
  ],
  structuredExamples: [
    {
      scenario: 'Abertura de spot vertical 9:16 para bebida artesanal',
      weakApproach: 'Vídeo cinematográfico bonito mostrando uma bebida deliciosa com qualidade ultra-realista.',
      strongApproach: 'Plano macro 50mm f/4 picado a 25°: gotículas frias condensam e descem pela lateral do vidro âmbar sobre ardósia escura sob luz lateral 3200K, abrindo gancho sensorial nos primeiros 2.5s.',
    },
  ],
  qualityRequirements: [
    'Objectivo comercial explícito ligado a acção ou percepção desejada do público.',
    'Mensagem comercial verificável sem promessas enganosas ou clichês vazios.',
  ],
  evaluationCriteria: [
    'Existe um gancho visual concreto no primeiro plano?',
    'O plano final reserva área segura para assinatura de marca?',
    'O ritmo respeita a duração total contratada?',
  ],
};
