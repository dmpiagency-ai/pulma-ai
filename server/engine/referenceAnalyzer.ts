import {
  REFERENCE_ROLE_LABELS_PT,
  StructuredVisualDNASchema,
  normalizeReferenceRole,
  type PerReferenceAnalysis,
  type ReferenceRoleId,
  type StructuredVisualDNA,
  type VideoDirectorMode,
} from '../../src/schemas/videoDirectorSchema';
import type { VisualReferenceItem } from '../../src/types/pulma';
import { sanitizeVaguePhrases } from './creativeBriefEngine';

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function pickPalette(references: VisualReferenceItem[]): {
  dominant: Array<{ hex: string; nome: string }>;
  secondary: Array<{ hex: string; nome: string }>;
  fromExplicitStyleReference: boolean;
} {
  // Architectural rule: ONLY extract palette colors from images explicitly designated
  // as `usageMode === 'style_reference'`. Default `source_material` uploads NEVER dictate art direction.
  const authorizedStyleRefs = references.filter((r) => r.usageMode === 'style_reference');
  const unique: string[] = [];
  for (const ref of authorizedStyleRefs) {
    for (const raw of ref.extractedColors || []) {
      const hex = raw.toUpperCase();
      if (/^#[0-9A-F]{6}$/.test(hex) && !unique.includes(hex)) {
        unique.push(hex);
      }
    }
  }
  const hasStyleColors = unique.length > 0;
  const fallback = ['#0D0E10', '#FF681C', '#FF9B28', '#A4A7AD'];
  for (const f of fallback) {
    if (unique.length < 4 && !unique.includes(f)) unique.push(f);
  }
  return {
    dominant: [
      { hex: unique[0] ?? '#0D0E10', nome: hasStyleColors ? 'Base da Referência de Estilo' : 'Base Estúdio PULMA' },
      { hex: unique[1] ?? '#FF681C', nome: hasStyleColors ? 'Acento da Referência de Estilo' : 'Acento Estúdio PULMA' },
    ],
    secondary: [
      { hex: unique[2] ?? '#FF9B28', nome: hasStyleColors ? 'Realce de Estilo' : 'Realce Secundário PULMA' },
      { hex: unique[3] ?? '#A4A7AD', nome: 'Neutro de Apoio' },
    ],
    fromExplicitStyleReference: hasStyleColors,
  };
}

function buildPerReferenceRule(
  role: ReferenceRoleId,
  ref: VisualReferenceItem,
  mode: VideoDirectorMode,
): Omit<PerReferenceAnalysis, 'referenceId' | 'fileName' | 'role' | 'roleLabel' | 'dominantHexColors'> {
  const desc = ref.description?.trim() || ref.name;
  const map: Record<ReferenceRoleId, { principles: string[]; app: string; nonLit: string; obs: string }> = {
    subject_identity: {
      principles: [
        'Isolar traços anatómicos, postura, proporções e textura real da pele/superfície.',
        'Separar a identidade do sujeito da luz e do cenário de origem.',
      ],
      app: `Preservar de forma consistente o sujeito definido por "${desc}" em todos os planos da sequência.`,
      nonLit: 'Não reproduzir o fundo, a pose exacta nem a paleta acidental da fotografia de origem.',
      obs: `Proporção ${ref.aspectLabel || 'editorial'}, contraste ${ref.contrastLabel || 'moderado'}.`,
    },
    product_reference: {
      principles: [
        'Mapear silhueta geométrica exacta, proporção rótulo/corpo e comportamento óptico da embalagem.',
        'Proteger zonas de marca sem distorção ou texto alucinado.',
      ],
      app: `Ancorar a aparência física do produto ("${desc}") como elemento invariante no plano de prova e no packshot final.`,
      nonLit: 'Reconstruir um cenário original de campanha em vez de copiar o fundo da foto de catálogo.',
      obs: `Acabamento superficial guiado pelos tons extraídos (${ref.extractedColors.slice(0, 3).join(', ') || 'neutros'}).`,
    },
    visual_style: {
      principles: [
        'Extrair densidade tonal, grau de contenção estética e relação entre sombras e destaques.',
        'Traduzir a atmosfera em parâmetros técnicos (contraste, saturação e acabamento material).',
      ],
      app: `Informar a linguagem estética global do modo ${mode} a partir de "${desc}".`,
      nonLit: 'Usar apenas como bússola tonal e de acabamento; não replicar composição ou objectos.',
      obs: `Contraste observado: ${ref.contrastLabel || 'médio-alto'}.`,
    },
    composition: {
      principles: [
        'Analisar regra de terços, peso visual, eixo de leitura e proporção de espaço negativo.',
        'Identificar zonas de respiro adequadas a tipografia de pós-produção.',
      ],
      app: `Adaptar a distribuição espacial e o equilíbrio figura-fundo de "${desc}" ao formato final.`,
      nonLit: 'Não copiar os mesmos adereços nem a disposição literal dos objectos da referência.',
      obs: `Enquadramento original detectado: ${ref.aspectLabel || 'misto'}.`,
    },
    camera_direction: {
      principles: [
        'Interpretar distância focal aparente, altura de horizonte, inclinação e profundidade de campo.',
        'Deduzir suporte compatível (tripé travado, slider ou dolly progressivo).',
      ],
      app: `Guiar selecção de lente e ângulos de câmara da sequência com base em "${desc}".`,
      nonLit: 'Adaptar trajectórias de câmara à duração curta do modelo de vídeo alvo.',
      obs: `Geometria de plano avaliada em ${ref.aspectLabel || 'formato base'}.`,
    },
    environment: {
      principles: [
        'Extrair escala espacial, profundidade de planos e relação entre base e fundo.',
        'Identificar densidade cenográfica para manter foco no produto.',
      ],
      app: `Construir um ambiente original equivalente em atmosfera e escala a "${desc}".`,
      nonLit: 'Nunca duplicar arquitectura específica ou elementos protegidos da imagem de referência.',
      obs: `Tratamento tonal de fundo guiado por ${ref.extractedColors[0] || '#0D0E10'}.`,
    },
    lighting: {
      principles: [
        'Identificar direcção aparente do key light, dureza da sombra, temperatura quente/fria e presença de rim light.',
        'Calcular rácio aproximado de contraste luz-chave / preenchimento.',
      ],
      app: `Replicar a lógica de iluminação de "${desc}" mantendo consistência Kelvin entre todas as cenas.`,
      nonLit: 'Aplicar o esquema de luz ao sujeito original do utilizador sem copiar o conteúdo da referência.',
      obs: `Contraste detectado: ${ref.contrastLabel || 'alto contraste'}.`,
    },
    materials: {
      principles: [
        'Avaliar rugosidade, porosidade, espessura de borda, reflexo especular e imperfeições tácteis.',
        'Evitar suavização artificial digital na tradução para prompts.',
      ],
      app: `Definir especificações de superfície física e acabamento fosco/brilhante a partir de "${desc}".`,
      nonLit: 'Extrair apenas a física do material, criando formas e objectos próprios para o projecto.',
      obs: `Gama cromática material: ${ref.extractedColors.slice(0, 3).join(', ') || 'orgânica'}.`,
    },
    animation_reference: {
      principles: [
        'Identificar cadência temporal (quadro a quadro vs contínuo), curva de aceleração e peso dos objectos.',
        'Observar ritmo de pausas (holds) e transições entre beats.',
      ],
      app: `Calibrar o comportamento temporal e easing da sequência com base em "${desc}".`,
      nonLit: 'Inventar uma coreografia original adaptada ao produto do utilizador.',
      obs: 'Aplicável apenas a comportamento cinético, nunca à cópia de sequência alheia.',
    },
    typography_reference: {
      principles: [
        'Mapear categoria tipográfica, relação de escala entre título e apoio, e margens de segurança.',
        'Definir áreas limpas no vídeo onde o texto será composto externamente.',
      ],
      app: `Reservar espaço negativo e hierarquia de pós-produção inspirada em "${desc}".`,
      nonLit: 'Não pedir ao gerador de vídeo para renderizar texto literal dentro dos frames.',
      obs: 'Destina-se a pós-produção vectorial após geração dos clips.',
    },
  };
  const entry = map[role];
  return {
    extractedPrinciples: entry.principles,
    projectApplication: entry.app,
    nonLiteralGuideline: entry.nonLit,
    technicalObservations: entry.obs,
  };
}

export async function analyzeReferencesForVideoDirector(input: {
  mode: VideoDirectorMode;
  objective: string;
  intention: string;
  referenceUrl?: string;
  references: VisualReferenceItem[];
  useLiveApi?: boolean;
}): Promise<StructuredVisualDNA> {
  const palette = pickPalette(input.references);
  const perReferenceAnalyses: PerReferenceAnalysis[] = input.references.map((ref) => {
    const role = normalizeReferenceRole(ref.role);
    const isStyleRef = ref.usageMode === 'style_reference';
    if (!isStyleRef) {
      return {
        referenceId: ref.id,
        fileName: ref.name,
        role,
        roleLabel: REFERENCE_ROLE_LABELS_PT[role],
        dominantHexColors: [],
        extractedPrinciples: [
          'Material de origem factual: preservar identidade real do sujeito/produto/marca sem extrair paleta de fundo ou estética.',
        ],
        projectApplication: `Usar "${ref.description?.trim() || ref.name}" exclusivamente como fonte factual e de preservação física.`,
        nonLiteralGuideline:
          'A direcção de arte, cor de fundo, layout, tipografia e iluminação vêm exclusivamente dos especialistas internos PULMA.',
        technicalObservations: `Modo activo: source_material (extracção de estilo bloqueada).`,
      };
    }
    const derived = buildPerReferenceRule(role, ref, input.mode);
    return {
      referenceId: ref.id,
      fileName: ref.name,
      role,
      roleLabel: REFERENCE_ROLE_LABELS_PT[role],
      dominantHexColors: ref.extractedColors?.length ? ref.extractedColors : [palette.dominant[0].hex],
      ...derived,
    };
  });

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && input.useLiveApi !== false) {
    try {
      const parts: Array<Record<string, unknown>> = [
        {
          text: [
            'És o motor de análise multimodal do PULMA VIDEO DIRECTOR.',
            'Analisa cada imagem de referência de forma independente segundo o seu papel atribuído e depois sintetiza um ADN Visual unificado e ORIGINAL (nunca instruas a copiar literalmente a composição de uma referência).',
            'Responde EXCLUSIVAMENTE em JSON válido em Português de Moçambique (pt-MZ) correspondendo ao esquema abaixo.',
            `Modo de produção: ${input.mode}`,
            `Objectivo: ${input.objective}`,
            `Intenção criativa: ${input.intention}`,
            input.referenceUrl ? `URL de apoio: ${input.referenceUrl}` : '',
            perReferenceAnalyses.length > 0
              ? `Referências fornecidas:\n${perReferenceAnalyses.map((r, i) => `${i + 1}. id=${r.referenceId} role=${r.role} (${r.roleLabel}) file=${r.fileName}`).join('\n')}`
              : 'Sem imagens carregadas — sintetiza a partir da intenção e do modo técnico.',
            JSON.stringify({
              subjectIdentity: '',
              visualStyle: '',
              composition: '',
              cameraDirection: '',
              lighting: '',
              colourPalette: {
                dominant: [{ hex: '#0D0E10', nome: '' }],
                secondary: [{ hex: '#FF681C', nome: '' }],
                contrastRatio: '',
                chromaticRelationships: '',
                backgroundTreatment: '',
              },
              materials: '',
              environment: '',
              animationLanguage: '',
              typographyDirection: '',
              continuityRules: ['', ''],
              preservationConstraints: [''],
              perReferenceAnalyses,
              approved: false,
              analysisSource: 'gemini_multimodal',
            }),
          ]
            .filter(Boolean)
            .join('\n\n'),
        },
      ];

      for (const ref of input.references.slice(0, 5)) {
        if (ref.dataUrl?.startsWith('data:image/')) {
          const match = ref.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
          if (match) {
            parts.push({
              inlineData: {
                mimeType: match[1],
                data: match[2],
              },
            });
          }
        }
      }

      const resp = await fetch(`${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.3,
          },
        }),
      });

      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = StructuredVisualDNASchema.safeParse({
            ...JSON.parse(raw),
            approved: false,
            analysisSource: 'gemini_multimodal',
          });
          if (parsed.success) {
            return parsed.data;
          }
        }
      }
    } catch {
      // Fall back cleanly to honest deterministic engine
    }
  }

  const hasSubjectRef = perReferenceAnalyses.some((r) => r.role === 'subject_identity');
  const hasProductRef = perReferenceAnalyses.some((r) => r.role === 'product_reference');
  const isStopMotion = input.mode === 'stop_motion';
  const isMotionDesign = input.mode === 'motion_design';
  const isCinema = input.mode === 'cinematography';
  const contrastLabel = input.references[0]?.contrastLabel || 'Contraste modelado 4:1–6:1';

  const preservationConstraints: string[] = [];
  if (hasSubjectRef) {
    preservationConstraints.push(
      'Preservar integralmente estrutura facial, proporções anatómicas, tom de pele e traços identificativos da referência subject_identity.',
    );
  }
  if (hasProductRef) {
    preservationConstraints.push(
      'Preservar geometria exacta da embalagem, tampa, proporção de rótulo e cor real do produto da referência product_reference.',
    );
  }
  if (preservationConstraints.length === 0) {
    preservationConstraints.push(
      'Preservar proporções reais do sujeito/produto principal descrito no briefing e manter zona limpa sem texto gerado pela IA.',
    );
  }
  if (isStopMotion) {
    preservationConstraints.push(
      'Preservar acabamento artesanal fosco e sombras de contacto físicas; impedir aspecto plástico CGI ou fluidez 60fps.',
    );
  }

  const safeIntention = sanitizeVaguePhrases(input.intention);
  const deterministic: StructuredVisualDNA = {
    subjectIdentity: hasSubjectRef
      ? 'Identidade humana ou personagem ancorada à referência `subject_identity` (estrutura facial, penteado, figurino e expressão preservados como invariantes entre planos).'
      : hasProductRef
        ? 'Produto principal ancorado à referência `product_reference` (silhueta, tampa, material e zona limpa de rótulo mantidos intactos entre cenas).'
        : `Sujeito central definido pela intenção do projecto: "${safeIntention.slice(0, 140)}".`,
    visualStyle: isStopMotion
      ? 'Stop-motion publicitário táctil contemporâneo (1:3 escala de mesa, estética artesanal de galeria, acabamento fosco).'
      : isMotionDesign
        ? 'Motion design arquitectónico de alto contraste com planos em profundidade Z e curvas de aceleração precisas.'
        : isCinema
          ? 'Linguagem cinematográfica comercial de alto contraste com assinatura óptica anamórfica e atmosfera volumétrica controlada.'
          : 'Publicidade comercial editorial contemporânea com rigor material, contraste controlado e clareza imediata em ecrã móvel.',
    composition:
      'Eixo central ancorado nos planos de prova/herói, regra de terços alternada com macro de abertura e mínimo de 30% de espaço negativo escuro limpo no fecho para composição tipográfica externa.',
    cameraDirection: isStopMotion
      ? 'Tripé pesado travado ou motion-control rígido de baixa amplitude (5% push-in ou 12cm slider), lente macro 50mm–85mm em f/4–f/5.6 para nitidez táctil.'
      : isCinema
        ? 'Lente anamórfica 40mm T2.0 e prime 65mm T2.8, altura ao nível do sujeito, travelling controlado de baixa velocidade respeitando eixo de 180°.'
        : 'Progressão macro 85mm f/4 -> plano médio 50mm f/4 -> packshot frontal 65mm f/5.6 em dolly motorizado constante.',
    lighting: isStopMotion
      ? 'Iluminação física LED/DMX travada sem flicker (3200K lateral a 45° esquerda), preenchimento negativo à direita e rim light âmbar destacando recortes e sombras de contacto.'
      : `Rácio luz-chave/preenchimento 4:1–6:1 (${contrastLabel}): key lateral motivado a 3200K–4500K, recorte rim definido na cor ${palette.dominant[1].hex} e fundo controlado sem vazamento.`,
    colourPalette: {
      dominant: palette.dominant,
      secondary: palette.secondary,
      contrastRatio: isStopMotion ? '5:1 físico entre volumes artesanais iluminados e base mineral escura.' : '6:1 comercial garantindo separação clara figura-fundo.',
      chromaticRelationships: `Base neutra escura (${palette.dominant[0].hex}) equilibrada com acento focal (${palette.dominant[1].hex}) e realce secundário (${palette.secondary[0].hex}).`,
      backgroundTreatment: 'Fundo mate de baixa reflectância (ardósia, basalto ou ciclorama negro #0D0E10) evitando ruído visual atrás do sujeito.',
    },
    materials: isStopMotion
      ? 'Argila polimérica fosca com micro-marcas subtis de escultura, papel algodão 300g recortado em camadas e base de ardósia natural.'
      : isMotionDesign
        ? 'Fitamento em carbono negro fosco, vidro fumado translúcido de aresta chanfrada e filetes luminosos âmbar controlados.'
        : 'Superfícies físicas reais (vidro espesso com condensação controlada, pedra mineral porosa, metal escovado e tecidos mate sem brilho sintético).',
    environment: isStopMotion
      ? 'Maquete física tabletop (escala 1:3) em estúdio fechado escuro, horizonte controlado sem fuga de iluminação.'
      : isMotionDesign
        ? 'Espaço gráfico profundo em três camadas Z (#0D0E10) sem horizonte físico ruidoso.'
        : 'Estúdio comercial minimalista escuro de profundidade controlada, coerente em todas as cenas do projecto.',
    animationLanguage: isStopMotion
      ? 'Cadência quadro a quadro a 12fps (em twos a 24fps), espaçamento discreto com holds deliberados de 4–6 frames e zero interpolação optical-flow.'
      : isMotionDesign
        ? 'Curva cubic-bezier(0.22, 1, 0.36, 1) com antecipação curta, aceleração decidida e travagem suave em pausa de leitura.'
        : 'Movimento físico ponderado e natural (dolly contínuo, micro-reacções de líquido/luz e transições em acção).',
    typographyDirection:
      'Tipografia vectorial aplicada exclusivamente em pós-produção (nunca gerada dentro do frame de IA). Zona limpa superior ou lateral de 30%–35% reservada no plano final.',
    continuityRules: [
      `Manter sempre a mesma temperatura Kelvin e direcção do key light (${isStopMotion ? '3200K travado a 45° esquerda' : 'lateral esquerda constante'}).`,
      `Repetir exactamente os tokens cromáticos (${palette.dominant[0].hex} / ${palette.dominant[1].hex}) e materiais em todos os prompts autónomos.`,
      'Ancorar o frame inicial da Cena N+1 ao estado geométrico final da Cena N.',
    ],
    preservationConstraints,
    perReferenceAnalyses,
    approved: false,
    analysisSource: 'deterministic_dev_engine',
  };

  return StructuredVisualDNASchema.parse(deterministic);
}
