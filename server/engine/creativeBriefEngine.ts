import {
  StructuredCreativeBriefSchema,
  type StopMotionSpecification,
  type StructuredCreativeBrief,
  type StructuredVisualDNA,
  type VideoDirectorMode,
} from '../../src/schemas/videoDirectorSchema';

export const BANNED_VAGUE_PHRASES: RegExp[] = [
  /beautiful cinematic video/gi,
  /ultra[- ]realistic professional quality/gi,
  /make it visually stunning/gi,
  /visually stunning/gi,
  /breathtaking masterpiece/gi,
  /v[ií]deo cinematogr[aá]fico bonito/gi,
  /qualidade profissional ultra[- ]realista/gi,
  /visualmente deslumbrante/gi,
  /obra[- ]prima incr[ií]vel/gi,
  /epic cinematic masterpiece/gi,
];

export function detectBannedVaguePhrases(text: string): string[] {
  const hits = new Set<string>();
  for (const regex of BANNED_VAGUE_PHRASES) {
    const matches = text.match(regex);
    if (matches) {
      for (const m of matches) hits.add(m);
    }
  }
  return Array.from(hits);
}

export function sanitizeVaguePhrases(text: string): string {
  let clean = text;
  for (const regex of BANNED_VAGUE_PHRASES) {
    clean = clean.replace(regex, 'produção comercial tecnicamente especificada com óptica, luz e materiais definidos');
  }
  return clean.trim();
}

export function buildStructuredCreativeBrief(input: {
  projectName: string;
  objective: string;
  intention: string;
  answers: Record<string, string>;
  format: string;
  durationSec: number;
  sceneCount: number;
  mode: VideoDirectorMode;
  visualDNA: StructuredVisualDNA;
  stopMotionSpec: StopMotionSpecification | null;
}): StructuredCreativeBrief {
  const cleanIntention = sanitizeVaguePhrases(input.intention);
  const subject =
    input.answers.elemento_heroi ||
    input.answers.marca ||
    input.projectName;
  const audience =
    input.answers.publico ||
    'Público urbano móvel (18–45 anos) atento a design contemporâneo, autenticidade material e narrativa directa.';
  const domBase = input.visualDNA.colourPalette.dominant[0]?.hex || '#0D0E10';
  const domAccent = input.visualDNA.colourPalette.dominant[1]?.hex || '#FF681C';

  const brief: StructuredCreativeBrief = {
    projectObjective: `${input.objective} em ${input.format} (${input.durationSec}s, ${input.sceneCount} cenas) orientado para retenção nos primeiros 2 segundos e clareza imediata do produto ou mensagem.`,
    targetAudience: audience,
    productOrSubject: subject,
    commercialMessage:
      input.answers.texto_principal ||
      `Comunicar o valor físico e diferenciador de "${subject}" através de prova visual directa, sem clichés promocionais.`,
    creativeConcept: `Direcção original construída para "${input.projectName}": ${cleanIntention.slice(0, 260)}. O contraste entre base escura controlada (${domBase}) e foco quente (${domAccent}) dirige o olhar do gancho táctil até à assinatura limpa.`,
    artDirection: `${input.visualDNA.visualStyle} Materiais principais: ${input.visualDNA.materials} Paleta governada por ${domBase} (base), ${domAccent} (acento focal) e ${input.visualDNA.colourPalette.secondary[0]?.hex || '#FF9B28'} (realce).`,
    visualLanguage: `${input.visualDNA.composition} Tratamento de fundo: ${input.visualDNA.colourPalette.backgroundTreatment}`,
    narrativeStructure: `Estrutura de ${input.sceneCount} cenas em ${input.durationSec}s: Abertura sensorial de gancho (0–25%) -> Prova física e construção de matéria (25–55%) -> Momento herói com máxima legibilidade (55–80%) -> Fecho estável com espaço negativo limpo para assinatura de marca (80–100%).`,
    cameraApproach: input.visualDNA.cameraDirection,
    lightingApproach: input.visualDNA.lighting,
    animationApproach: input.stopMotionSpec
      ? `${input.stopMotionSpec.frameToFrameBehavior} ${input.stopMotionSpec.intendedAnimationRhythm}`
      : input.visualDNA.animationLanguage,
    productionStyle:
      input.mode === 'stop_motion'
        ? 'Stop-motion físico artesanal de estúdio em maquete tabletop'
        : input.mode === 'motion_design'
          ? 'Motion graphics modular com profundidade Z e composição em camadas'
          : input.mode === 'product_film'
            ? 'Filme macro publicitário de produto em estúdio controlado'
            : input.mode === 'cinematography'
              ? 'Sequência cinematográfica de atmosfera óptica e iluminação motivada'
              : 'Vídeo comercial de estúdio orientado a conversão e continuidade multi-cena',
    finalOutputFormat: `${input.format} · ${input.durationSec}s totais divididos em ${input.sceneCount} clips autónomos prontos para montagem externa.`,
  };

  return StructuredCreativeBriefSchema.parse(brief);
}
