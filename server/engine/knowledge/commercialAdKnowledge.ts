import {
  PulmaCreativeDirectionDocSchema,
  TextSafeLayoutBlueprintSchema,
  type PulmaCreativeDirectionDoc,
  type TextSafeLayoutBlueprint,
  type UpgradedPromptInfo,
  type VerifiedAssetProfile,
} from '../../../src/schemas/assetIntelligenceSchema';
import type { AspectRatioOption, VisualReferenceItem } from '../../../src/types/pulma';
import {
  PULMA_INTERNAL_AD_ARCHETYPES,
  type InternalAdArchetype,
} from './internalReferenceLibrary';

const BANNED_VAGUE_BUZZWORDS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bultra[- ]?realistic\b/gi, label: 'ultra-realistic' },
  { pattern: /\bhyper[- ]?realistic\b/gi, label: 'hyper-realistic' },
  { pattern: /\bphotorealistic\b/gi, label: 'photorealistic' },
  { pattern: /\bstunning\b/gi, label: 'stunning' },
  { pattern: /\bbeautiful\b/gi, label: 'beautiful' },
  { pattern: /\bamazing\b/gi, label: 'amazing' },
  { pattern: /\bmasterpiece\b/gi, label: 'masterpiece' },
  { pattern: /\bprofessional quality\b/gi, label: 'professional quality' },
  { pattern: /\bvisually stunning\b/gi, label: 'visually stunning' },
  { pattern: /\b8k\b/gi, label: '8k' },
  { pattern: /\b4k\b/gi, label: '4k' },
];

export function selectCommercialAdArchetype(params: {
  assetProfile: VerifiedAssetProfile;
  idea: string;
  specialistId?: string;
}): InternalAdArchetype {
  const { assetProfile, idea } = params;
  const hasPriceList =
    assetProfile.assets.some((a) => a.category === 'PRICE_LIST' || a.category === 'PRODUCT_CATALOG') ||
    assetProfile.confirmedFacts.allPriceItems.length >= 2;
  const hasService = assetProfile.assets.some((a) => a.category === 'SERVICE_IMAGE');
  const hay = [
    idea,
    assetProfile.confirmedFacts.product?.value || '',
    assetProfile.confirmedFacts.service?.value || '',
    assetProfile.confirmedFacts.brandName?.value || '',
    ...assetProfile.assets.map((a) => `${a.fileName} ${a.detectedProductOrService || ''}`),
  ]
    .join(' ')
    .toLowerCase();

  // Multi-item price lists, catalogs, or service ads route directly to retail-service-trust-catalog
  if (hasPriceList || hasService) {
    return PULMA_INTERNAL_AD_ARCHETYPES.find((a) => a.id === 'retail-service-trust-catalog')!;
  }

  for (const arch of PULMA_INTERNAL_AD_ARCHETYPES) {
    if (arch.id === 'retail-service-trust-catalog') continue;
    if (arch.bestForKeywords.test(hay)) {
      return arch;
    }
  }

  // Fallback for general product ads or promotional posters
  if (assetProfile.confirmedFacts.promotionalPrice || assetProfile.confirmedFacts.regularPrice) {
    return PULMA_INTERNAL_AD_ARCHETYPES.find((a) => a.id === 'price-led-food-promo')!;
  }

  return PULMA_INTERNAL_AD_ARCHETYPES.find((a) => a.id === 'bold-brand-packshot-campaign')!;
}

function getExplicitStyleReferences(
  assetProfile: VerifiedAssetProfile,
  rawReferences: VisualReferenceItem[],
): Array<{ assetId: string; fileName: string; hexColors: string[]; contrast: string }> {
  const out: Array<{ assetId: string; fileName: string; hexColors: string[]; contrast: string }> = [];
  for (const asset of assetProfile.assets) {
    if (asset.usageMode === 'style_reference' && asset.styleExtractionAllowed) {
      const raw = rawReferences.find((r) => r.id === asset.assetId);
      if (raw) {
        out.push({
          assetId: asset.assetId,
          fileName: asset.fileName,
          hexColors: (raw.extractedColors || [])
            .filter((h) => /^#[0-9A-Fa-f]{6}$/.test(h))
            .map((h) => h.toUpperCase()),
          contrast: raw.contrastLabel || 'alto contraste editorial',
        });
      }
    }
  }
  return out;
}

export function buildPulmaCreativeDirection(params: {
  assetProfile: VerifiedAssetProfile;
  rawReferences: VisualReferenceItem[];
  archetype: InternalAdArchetype;
  idea: string;
  isVideoTask: boolean;
}): PulmaCreativeDirectionDoc {
  const { assetProfile, rawReferences, archetype, isVideoTask } = params;
  const styleRefs = getExplicitStyleReferences(assetProfile, rawReferences);
  const usingExplicitStyle = styleRefs.length > 0;

  const productLabel =
    assetProfile.confirmedFacts.product?.value ||
    assetProfile.confirmedFacts.service?.value ||
    'o produto/serviço principal do utilizador';

  const preservationRules: string[] = [
    `Verdade do produto: preservar integralmente forma, embalagem, rótulo, proporções, cores intrínsecas e características distintivas de "${productLabel}".`,
    'Não substituir o produto fornecido por um semelhante inventado nem alterar detalhes da embalagem.',
  ];
  if (assetProfile.confirmedFacts.hasOriginalLogo) {
    preservationRules.push(
      'Logótipo original fornecido: preservar geometria, cores e área de respiro sem redesenhar ou regenerar via IA.',
    );
  }
  for (const t of assetProfile.confirmedFacts.visiblePackaging.slice(0, 3)) {
    preservationRules.push(t);
  }

  let canvasColourSystem = { ...archetype.studioCanvasPalette };
  let lightingAndPhotography = `${archetype.lightingRig} ${archetype.cameraAndLens}`;
  let styleSource: PulmaCreativeDirectionDoc['styleSource'] = 'pulma_internal_knowledge';
  let internalRefs = [
    'pulma-commercial-ad-design/SKILL.md',
    `pulma-commercial-ad-design/references/visual-pattern-library.md (${archetype.internalRefCode})`,
    'pulma-commercial-ad-design/references/qa-checklist.md',
  ];

  if (usingExplicitStyle) {
    styleSource = 'explicit_user_style_reference';
    const first = styleRefs[0];
    const primaryBg = first.hexColors[0] || archetype.studioCanvasPalette.primaryBgHex;
    const accent = first.hexColors[1] || archetype.studioCanvasPalette.accentHex;
    const secondary = first.hexColors[2] || archetype.studioCanvasPalette.secondarySurfaceHex;
    canvasColourSystem = {
      primaryBgHex: primaryBg,
      secondarySurfaceHex: secondary,
      accentHex: accent,
      textContrastRule: `Garantir contraste mínimo de 4.5:1 para copy em português sobre a base autorizada (${primaryBg}).`,
      rationalePtMz: `Paleta extraída EXCLUSIVAMENTE da imagem explicitamente designada como referência de estilo ("${first.fileName}"). Materiais de origem continuam isolados.`,
    };
    lightingAndPhotography = `Atmosfera tonal guiada pela referência de estilo autorizada ("${first.fileName}", contraste: ${first.contrast}). ${archetype.cameraAndLens}`;
    internalRefs = [
      ...internalRefs,
      `Referência de estilo autorizada pelo utilizador: ${first.fileName}`,
    ];
  } else if (isVideoTask) {
    internalRefs = [
      'pulma-video-director/knowledge/domains',
      ...internalRefs,
    ];
  }

  const hasExistingPoster = assetProfile.assets.some((a) => a.category === 'EXISTING_ADVERTISEMENT');
  const conceptSuffix = hasExistingPoster
    ? ' A composição antiga do cartaz carregado foi ignorada; apenas os dados factuais e o produto foram reutilizados.'
    : '';

  const doc: PulmaCreativeDirectionDoc = {
    archetypeId: archetype.id,
    archetypeName: archetype.namePtMz,
    skillSource: isVideoTask ? 'pulma-video-director' : 'pulma-commercial-ad-design',
    internalReferencesConsulted: internalRefs,
    styleSource,
    creativeConceptPtMz: usingExplicitStyle
      ? `Direcção comercial original "${archetype.namePtMz}" para ${productLabel}, combinando hierarquia PULMA com a paleta/atmosfera da referência de estilo autorizada.${conceptSuffix}`
      : `Direcção comercial original "${archetype.namePtMz}" desenvolvida exclusivamente com conhecimento interno PULMA para destacar ${productLabel} com clareza mobile.${conceptSuffix}`,
    commercialHierarchy: archetype.focalHierarchy,
    compositionArchitecture: `${archetype.compositionGrid} ${archetype.negativeSpaceReservation}`,
    canvasColourSystem,
    typographySystem: archetype.typographySystem,
    lightingAndPhotography,
    productAndLogoPreservationRules: preservationRules,
  };

  return PulmaCreativeDirectionDocSchema.parse(doc);
}

export function buildTextSafeLayoutBlueprint(params: {
  assetProfile: VerifiedAssetProfile;
  archetype: InternalAdArchetype;
  aspectRatio: AspectRatioOption;
}): TextSafeLayoutBlueprint {
  const { assetProfile, archetype, aspectRatio } = params;
  const cf = assetProfile.confirmedFacts;

  const hasExactCommercialCopy = Boolean(
    cf.hasOriginalLogo ||
      cf.promotionalPrice?.value ||
      cf.regularPrice?.value ||
      cf.allPriceItems.length > 0 ||
      cf.contacts.length > 0 ||
      cf.addresses.length > 0 ||
      cf.marketingCopy.length > 0,
  );

  const textProductionMode: TextSafeLayoutBlueprint['textProductionMode'] = hasExactCommercialCopy
    ? 'hybrid_artwork_typesetting'
    : 'hybrid_artwork_typesetting';

  const productName = cf.product?.value || cf.service?.value || '[INSERIR PRODUTO OU SERVIÇO]';
  const brandPrefix = cf.brandName?.value ? `${cf.brandName.value} — ` : '';
  const headline = cf.product?.value
    ? cf.promotionalPrice?.value
      ? `Promoção: ${cf.product.value}`
      : `${brandPrefix}${cf.product.value}`
    : cf.service?.value
      ? `${brandPrefix}${cf.service.value}`
      : '[INSERIR TÍTULO PRINCIPAL]';

  const supportingLine =
    cf.allPriceItems.length >= 2
      ? cf.allPriceItems.map((i) => i.value).join(' · ')
      : cf.marketingCopy[0]?.value || '';

  const priceDisplay =
    cf.promotionalPrice?.value ||
    cf.regularPrice?.value ||
    (cf.allPriceItems.length === 1 ? cf.allPriceItems[0].value : '') ||
    '';

  const promotionalBadge = cf.promotionalPrice?.value
    ? 'Oferta especial'
    : '';

  const contactLine = cf.contacts[0]?.value || '[INSERIR CONTACTO WHATSAPP]';
  const addressOrTerms = cf.addresses[0]?.value || '';

  const ctaText =
    cf.contacts.length > 0
      ? 'Pedir pelo WhatsApp'
      : 'Encomendar';

  const bp: TextSafeLayoutBlueprint = {
    textProductionMode,
    modeRationalePtMz:
      'Modo Híbrido (Arte limpa + Tipografia editável): o gerador de imagem produz apenas fotografia/composição com zonas vazias reservadas e zero texto alucinado. O logótipo original, preços exactos em MT e contactos são aplicados em pós-produção editável para garantir 100% de rigor.',
    aspectRatio,
    safeMargins: '8% nas laterais e 6% no topo/base para segurança total em ecrãs móveis (feed 4:5 e stories 9:16).',
    editableLogoPreservationRule: cf.hasOriginalLogo
      ? 'Colocar o ficheiro original do logótipo (asset BRAND_LOGO) sem distorção, alteração de cor nem regeneração por IA, com respiro mínimo igual à altura do ícone.'
      : 'Se o cliente fornecer logótipo posteriormente, aplicar no canto superior reservado em camada vectorial editável.',
    zones: archetype.zoneLayout,
    exactCopy: {
      headline,
      supportingLine,
      priceDisplay: priceDisplay || '[INSERIR PREÇO EM MT]',
      promotionalBadge,
      ctaText,
      contactLine,
      addressOrTerms,
    },
  };

  return TextSafeLayoutBlueprintSchema.parse(bp);
}

export function analyzeAndUpgradeExistingPrompt(
  rawPrompt: string | undefined,
  assetProfile: VerifiedAssetProfile,
  direction: PulmaCreativeDirectionDoc,
): UpgradedPromptInfo | null {
  if (!rawPrompt || !rawPrompt.trim()) return null;

  const diagnosedWeaknesses: string[] = [];
  for (const rule of BANNED_VAGUE_BUZZWORDS) {
    if (rule.pattern.test(rawPrompt)) {
      diagnosedWeaknesses.push(`Adjectivo/termo vago detectado: "${rule.label}" (não orienta câmara, luz nem hierarquia).`);
    }
  }
  if (!/\b(4:5|9:16|1:1|16:9|aspect ratio)\b/i.test(rawPrompt)) {
    diagnosedWeaknesses.push('Falta proporção/formato explícito (ex.: 4:5 ou 9:16).');
  }
  if (!/\b(negative space|reserved|text zone|margin|layout)\b/i.test(rawPrompt)) {
    diagnosedWeaknesses.push('Falta reserva de espaço negativo para tipografia editável e logótipo.');
  }
  if (!/\b(lens|mm|lighting|softbox|key light|rim light|shadow)\b/i.test(rawPrompt)) {
    diagnosedWeaknesses.push('Falta especificação óptica de lente, iluminação e sombras de contacto.');
  }
  if (diagnosedWeaknesses.length === 0) {
    diagnosedWeaknesses.push('Prompt original carece de estrutura explícita de preservação do produto e separação de texto seguro.');
  }

  const isVideo = /\b(video|motion|clip|camera pan|dolly|stop[- ]?motion|frames?)\b/i.test(rawPrompt);
  const taskLabel = isVideo
    ? 'Vídeo / animação comercial'
    : /\b(poster|ad|advertisement|an[uú]ncio|campaign|campanha|flyer)\b/i.test(rawPrompt)
      ? 'Anúncio publicitário / cartaz comercial'
      : 'Fotografia comercial de produto';

  return {
    detectedOriginalTask: taskLabel,
    diagnosedWeaknesses,
    improvementsApplied: [
      `Substituídos termos vagos por direcção óptica, de luz e de composição concreta (${direction.archetypeName}).`,
      `Adicionada regra de preservação do sujeito "${assetProfile.confirmedFacts.product?.value || 'produto principal'}" e proibição de texto/logótipo alucinado.`,
      'Reservadas zonas limpas de espaço negativo com mapa de layout separado para copy exacta em português (Moçambique).',
      'Adaptado às regras estruturais do modelo externo seleccionado sem inventar capacidades não verificadas.',
    ],
  };
}
