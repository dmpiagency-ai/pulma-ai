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
import {
  loadCommercialAdSkillPack,
  loadCommercialArchetypeReferenceImage,
  loadPostReadyVrePromptBlueprint,
} from './skillRegistryLoader';
import {
  collectMediaPartsFromReferences,
  getGeminiRuntimeStatus,
  invokeGeminiStructured,
  invokeGeminiText,
  throwIfLiveGeminiFailed,
  type GeminiMediaPart,
} from '../geminiRuntime';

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

const COMMERCIAL_LAYOUT_INTENT_REGEX =
  /\b(an[úu]ncio|publicidade|cartaz|flyer|banner|promo[çc][ãa]o|promover|oferta|desconto|pre[çc]o|cat[áa]logo|tabela\s+de\s+pre[çc]os|whatsapp|encomenda|campanha\s+comercial|post\s+comercial|post\s+para|publica[çc][ãa]o|divulga[çc][ãa]o|vende|venda|lan[çc]amento\s+comercial|menu\s+de|card[áa]pio|instagram|facebook|story|stories)\b/i;

export function userExplicitlyRequestedBlankTextZones(idea: string): boolean {
  return /\b(sem\s+texto|sem\s+letras|sem\s+tipografia|apenas\s+fundo|fundo\s+limpo\s+para\s+editar|espa[çc]o\s+vazio\s+para\s+texto|para\s+colocar\s+texto\s+no\s+canva|para\s+editar\s+no\s+photoshop|no\s+text|text-free|blank\s+background\s+only)\b/i.test(
    idea || '',
  );
}

const BOTTLE_OR_PACKSHOT_REGEX =
  /\b(sumo|bebida|garrafa|lata|refrigerante|[aá]gua|cerveja|vinho|caf[eé]|ch[aá]|energ[eé]tico|iogurte|leite|embalagem|packshot|frasco|perfume)\b/i;

/**
 * Determines whether the current creative task actually requires a text-safe
 * commercial layout blueprint (header, headline, price badge, CTA zones).
 */
export function taskRequiresLayoutBlueprint(params: {
  assetProfile: VerifiedAssetProfile;
  idea: string;
  routedCapability?: string;
}): boolean {
  const { assetProfile, idea, routedCapability } = params;
  if (routedCapability === 'animation-engineering' || routedCapability === 'visual-reverse-engineering') {
    return false;
  }
  const cf = assetProfile.confirmedFacts;
  const hasCommercialFacts = Boolean(
    cf.hasOriginalLogo ||
      cf.brandName?.value ||
      cf.promotionalPrice?.value ||
      cf.regularPrice?.value ||
      cf.allPriceItems.length > 0 ||
      cf.contacts.length > 0 ||
      cf.addresses.length > 0 ||
      cf.marketingCopy.length > 0,
  );
  const hasCommercialAsset = assetProfile.assets.some(
    (a) =>
      a.category === 'EXISTING_ADVERTISEMENT' ||
      a.category === 'PRICE_LIST' ||
      a.category === 'PRODUCT_CATALOG' ||
      a.category === 'BRAND_LOGO' ||
      a.category === 'CONTACT_INFORMATION' ||
      a.category === 'BUSINESS_DOCUMENT',
  );
  if (hasCommercialFacts || hasCommercialAsset) return true;
  if (COMMERCIAL_LAYOUT_INTENT_REGEX.test(idea || '')) return true;
  if (routedCapability === 'creative-shortcuts') return false;
  return Boolean(cf.product?.value || cf.service?.value);
}

function isSyntheticFilenameLike(text: string): boolean {
  const stem = text
    .replace(/^campanha\s+com\s+/i, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .trim();
  if (!stem) return true;
  if (
    /^(?:imagem[-_ ]?colada|video[-_ ]?colado|material[-_ ]?carregado|materiais\s+carregados|image|photo|foto|video|blob|capture|screenshot|captura|whatsapp[-_ ]?image|img|dsc|pxl|mvimg|dcim|bk\d+)[-_ \d]*[a-f0-9]*$/i.test(
      stem,
    )
  ) {
    return true;
  }
  if (/^[a-z]{1,3}\d{4,}(?:[_-][a-z0-9]+)?$/i.test(stem)) {
    return true;
  }
  return /^[\d_-]+$/.test(stem);
}

function deriveSubjectLabel(assetProfile: VerifiedAssetProfile, idea: string): {
  label: string;
  hasConfirmedProduct: boolean;
} {
  const cf = assetProfile.confirmedFacts;
  if (cf.product?.value?.trim()) {
    return { label: cf.product.value.trim(), hasConfirmedProduct: true };
  }
  if (cf.service?.value?.trim()) {
    return { label: cf.service.value.trim(), hasConfirmedProduct: false };
  }
  const cleanIdea = (idea || '')
    .replace(/\/[a-z0-9_-]+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleanIdea.length >= 3 && !isSyntheticFilenameLike(cleanIdea)) {
    return {
      label: cleanIdea.length > 120 ? `${cleanIdea.slice(0, 117)}…` : cleanIdea,
      hasConfirmedProduct: false,
    };
  }
  if (assetProfile.assets.length > 0 && !isSyntheticFilenameLike(assetProfile.assets[0].fileName)) {
    const cleanName = assetProfile.assets[0].fileName
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    if (cleanName.length >= 3) {
      return {
        label: cleanName,
        hasConfirmedProduct: false,
      };
    }
  }
  return { label: 'sujeito visual do material enviado', hasConfirmedProduct: false };
}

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
    if (arch.id === 'retail-service-trust-catalog' || arch.id === 'editorial-campaign-visual') continue;
    if (arch.bestForKeywords.test(hay)) {
      return arch;
    }
  }

  // Only select bottle/packshot archetype when there is genuine packaging/bottle evidence
  if (BOTTLE_OR_PACKSHOT_REGEX.test(hay)) {
    return PULMA_INTERNAL_AD_ARCHETYPES.find((a) => a.id === 'bold-brand-packshot-campaign')!;
  }

  // Confirmed product (with or without explicit price) -> clean minimal product spotlight
  // Note: `price-led-food-promo` is NEVER used as a generic price fallback because it prescribes meals, sauces, and ceramic surfaces.
  const hasConfirmedProduct = Boolean(assetProfile.confirmedFacts.product?.value);
  if (hasConfirmedProduct) {
    return PULMA_INTERNAL_AD_ARCHETYPES.find((a) => a.id === 'minimal-product-feature-callouts')!;
  }

  // Safe neutral editorial fallback for posters, graphics, conceptual ideas, or uninspected files
  return PULMA_INTERNAL_AD_ARCHETYPES.find((a) => a.id === 'editorial-campaign-visual')!;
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
  const { assetProfile, rawReferences, archetype, idea, isVideoTask } = params;
  const styleRefs = getExplicitStyleReferences(assetProfile, rawReferences);
  const usingExplicitStyle = styleRefs.length > 0;
  const { label: subjectLabel, hasConfirmedProduct } = deriveSubjectLabel(assetProfile, idea);
  const hasProductPhoto = assetProfile.assets.some((a) => a.category === 'PRODUCT_IMAGE');
  const uninspectedAll =
    assetProfile.assets.length > 0 &&
    (assetProfile.uninspectedAssetNames?.length ?? 0) >= assetProfile.assets.length;

  const preservationRules: string[] = [];
  if (hasConfirmedProduct || (hasProductPhoto && !uninspectedAll)) {
    preservationRules.push(
      `Preservar integralmente a forma, embalagem, rótulo, proporções e cores reais de "${subjectLabel}", sem substituir por um artigo inventado.`,
    );
  } else {
    preservationRules.push(
      `Preservar fidelidade directa ao tema pedido ("${subjectLabel}") sem inventar produtos, embalagens, marcas, preços ou contactos não fornecidos.`,
    );
  }

  if (assetProfile.confirmedFacts.hasOriginalLogo) {
    preservationRules.push(
      'Logótipo original fornecido: preservar geometria, cores e área de respiro no editor externo sem regenerar via IA.',
    );
  }
  for (const t of assetProfile.confirmedFacts.visiblePackaging.slice(0, 3)) {
    if (t.trim() && !preservationRules.includes(t.trim())) {
      preservationRules.push(t.trim());
    }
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
      rationalePtMz: `Paleta extraída exclusivamente da imagem marcada como referência de estilo ("${first.fileName}").`,
    };
    lightingAndPhotography = `Atmosfera tonal guiada pela referência de estilo autorizada ("${first.fileName}", contraste: ${first.contrast}). ${archetype.cameraAndLens}`;
    internalRefs = [
      ...internalRefs,
      `Referência de estilo autorizada pelo utilizador: ${first.fileName}`,
    ];
  } else if (isVideoTask) {
    internalRefs = ['pulma-video-director/knowledge/domains', ...internalRefs];
  }

  const hasExistingPoster = assetProfile.assets.some((a) => a.category === 'EXISTING_ADVERTISEMENT');
  const conceptSuffix = hasExistingPoster
    ? ' A composição antiga do material carregado foi ignorada; apenas os dados factuais confirmados foram reutilizados.'
    : '';

  const doc: PulmaCreativeDirectionDoc = {
    archetypeId: archetype.id,
    archetypeName: archetype.namePtMz,
    skillSource: isVideoTask ? 'pulma-video-director' : 'pulma-commercial-ad-design',
    internalReferencesConsulted: internalRefs,
    styleSource,
    creativeConceptPtMz: usingExplicitStyle
      ? `Direcção "${archetype.namePtMz}" para "${subjectLabel}", combinando a estrutura PULMA com a atmosfera da referência de estilo autorizada.${conceptSuffix}`
      : `Direcção "${archetype.namePtMz}" desenvolvida para destacar "${subjectLabel}" com clareza visual e leitura mobile.${conceptSuffix}`,
    commercialHierarchy: archetype.focalHierarchy,
    compositionArchitecture: `${archetype.compositionGrid} ${archetype.negativeSpaceReservation}`,
    canvasColourSystem,
    typographySystem: archetype.typographySystem,
    lightingAndPhotography,
    productAndLogoPreservationRules: preservationRules,
  };

  return PulmaCreativeDirectionDocSchema.parse(doc);
}

/**
 * Generates live commercial advertising art direction via the central Gemini runtime
 * by injecting `.agents/skills/pulma-commercial-ad-design/` selectively as `system_instruction`.
 */
export async function buildPulmaCreativeDirectionWithLiveSkill(params: {
  assetProfile: VerifiedAssetProfile;
  rawReferences: VisualReferenceItem[];
  archetype: InternalAdArchetype;
  idea: string;
  isVideoTask: boolean;
  useLiveApi?: boolean;
}): Promise<{
  direction: PulmaCreativeDirectionDoc;
  executedLiveGemini: boolean;
  skillFilesLoaded: string[];
}> {
  const baseline = buildPulmaCreativeDirection(params);
  const commSkillPack = loadCommercialAdSkillPack();
  const runtime = getGeminiRuntimeStatus();

  if (!runtime.configured || params.useLiveApi === false || params.isVideoTask) {
    return {
      direction: baseline,
      executedLiveGemini: false,
      skillFilesLoaded: commSkillPack.filesLoaded,
    };
  }

  const styleRefs = getExplicitStyleReferences(params.assetProfile, params.rawReferences);
  const usingExplicitStyle = styleRefs.length > 0;
  const cf = params.assetProfile.confirmedFacts;

  const { mediaParts } = collectMediaPartsFromReferences(params.rawReferences);

  const systemInstruction = [
    commSkillPack.systemInstruction,
    '',
    'REGRAS DE ISOLAMENTO OBRIGATÓRIAS PULMA AI:',
    '- Materiais marcados como SOURCE_MATERIAL fornecem APENAS factos, sujeito ou produto. NUNCA herdes cores de fundo, tipografia ou layout antigo desses materiais.',
    '- Só adoptes paleta/estética de anexos explicitamente marcados como STYLE_REFERENCE.',
    '- NUNCA inventes produtos, garrafas, embalagens, preços, contactos, moradas ou nomes de marca ausentes dos factos confirmados.',
    '- Se um ficheiro não foi inspeccionado visualmente, NUNCA descrevas detalhes visuais como confirmados.',
    '- NUNCA uses adjectivos vagos banidos (ultra-realistic, hyper-realistic, stunning, masterpiece, 8k, 4k).',
    '- Responde EXCLUSIVAMENTE em JSON válido correspondendo ao esquema PulmaCreativeDirectionDocSchema em Português de Moçambique (pt-MZ).',
  ].join('\n');

  const userPrompt = [
    `Intenção do utilizador: ${params.idea}`,
    `Arquétipo interno seleccionado: ${params.archetype.internalRefCode} — ${params.archetype.namePtMz} (${params.archetype.id})`,
    `Produto/Serviço confirmado: ${cf.product?.value || cf.service?.value || 'Nenhum produto específico confirmado'}`,
    `Marca confirmada: ${cf.brandName?.value || (cf.hasOriginalLogo ? 'Logótipo original fornecido' : 'Nenhuma')}`,
    `Preço confirmado: ${cf.promotionalPrice?.value || cf.regularPrice?.value || 'Nenhum'}`,
    `Contacto confirmado: ${cf.contacts[0]?.value || 'Nenhum'}`,
    `Modo de estilo: ${usingExplicitStyle ? `explicit_user_style_reference (${styleRefs.map((s) => s.fileName).join(', ')})` : 'pulma_internal_knowledge'}`,
    `Estrutura JSON alvo (mantém rigorosamente as cores hex #RRGGBB e campos obrigatórios):\n${JSON.stringify(baseline)}`,
  ].join('\n\n');

  const liveRes = await invokeGeminiStructured({
    systemInstruction,
    userPrompt,
    mediaParts: mediaParts.slice(0, 4),
    schema: PulmaCreativeDirectionDocSchema,
    postProcessJson: (parsed) => {
      const rawCanvas =
        parsed.canvasColourSystem && typeof parsed.canvasColourSystem === 'object'
          ? (parsed.canvasColourSystem as Record<string, unknown>)
          : {};
      const sourceOnlyColors = new Set(
        params.rawReferences
          .filter((r) => r.usageMode !== 'style_reference')
          .flatMap((r) => (r.extractedColors || []).map((c) => c.toUpperCase())),
      );
      const allowedStyleColors = new Set(
        styleRefs.flatMap((s) => s.hexColors.map((c) => c.toUpperCase())),
      );

      const safeHex = (candidate: unknown, fallback: string): string => {
        if (typeof candidate !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(candidate)) {
          return fallback;
        }
        const upper = candidate.toUpperCase();
        if (!usingExplicitStyle && sourceOnlyColors.has(upper)) return fallback;
        if (usingExplicitStyle && sourceOnlyColors.has(upper) && !allowedStyleColors.has(upper)) {
          return fallback;
        }
        return upper;
      };

      return {
        ...parsed,
        archetypeId: baseline.archetypeId,
        skillSource: baseline.skillSource,
        styleSource: baseline.styleSource,
        internalReferencesConsulted: baseline.internalReferencesConsulted,
        canvasColourSystem: {
          ...baseline.canvasColourSystem,
          ...rawCanvas,
          primaryBgHex: safeHex(rawCanvas.primaryBgHex, baseline.canvasColourSystem.primaryBgHex),
          secondarySurfaceHex: safeHex(
            rawCanvas.secondarySurfaceHex,
            baseline.canvasColourSystem.secondarySurfaceHex,
          ),
          accentHex: safeHex(rawCanvas.accentHex, baseline.canvasColourSystem.accentHex),
        },
        productAndLogoPreservationRules:
          Array.isArray(parsed.productAndLogoPreservationRules) &&
          parsed.productAndLogoPreservationRules.length > 0
            ? parsed.productAndLogoPreservationRules
            : baseline.productAndLogoPreservationRules,
      };
    },
  });

  if (!liveRes.ok) {
    throwIfLiveGeminiFailed(liveRes);
  }

  return {
    direction: liveRes.data,
    executedLiveGemini: true,
    skillFilesLoaded: commSkillPack.filesLoaded,
  };
}

export function buildTextSafeLayoutBlueprint(params: {
  assetProfile: VerifiedAssetProfile;
  archetype: InternalAdArchetype;
  aspectRatio: AspectRatioOption;
  idea?: string;
  requiresLayoutBlueprint?: boolean;
}): TextSafeLayoutBlueprint {
  const { assetProfile, archetype, aspectRatio, idea = '' } = params;
  const cf = assetProfile.confirmedFacts;
  const requiresLayout =
    params.requiresLayoutBlueprint ??
    taskRequiresLayoutBlueprint({ assetProfile, idea });

  const brandPrefix = cf.brandName?.value ? `${cf.brandName.value} — ` : '';
  const headline = cf.product?.value
    ? cf.promotionalPrice?.value
      ? `Promoção: ${cf.product.value}`
      : `${brandPrefix}${cf.product.value}`
    : cf.service?.value
      ? `${brandPrefix}${cf.service.value}`
      : cf.brandName?.value
        ? cf.brandName.value
        : cf.marketingCopy[0]?.value || '';

  const supportingLine =
    cf.allPriceItems.length >= 2
      ? cf.allPriceItems.map((i) => i.value).join(' · ')
      : cf.marketingCopy[0]?.value && cf.marketingCopy[0].value !== headline
        ? cf.marketingCopy[0].value
        : '';

  const priceDisplay =
    cf.promotionalPrice?.value ||
    cf.regularPrice?.value ||
    (cf.allPriceItems.length === 1 ? cf.allPriceItems[0].value : '') ||
    '';

  const promotionalBadge = cf.promotionalPrice?.value ? 'Oferta especial' : '';

  const contactLine = cf.contacts[0]?.value || '';
  const addressOrTerms = cf.addresses[0]?.value || '';

  const ctaText = cf.contacts.length > 0 ? 'Pedir pelo WhatsApp' : '';

  const wantsBlankTextZones = userExplicitlyRequestedBlankTextZones(idea);
  const textProductionMode: TextSafeLayoutBlueprint['textProductionMode'] = wantsBlankTextZones
    ? 'hybrid_artwork_typesetting'
    : 'model_native_text';

  const bp: TextSafeLayoutBlueprint = {
    requiresLayoutBlueprint: requiresLayout,
    textProductionMode,
    modeRationalePtMz: wantsBlankTextZones
      ? 'Modo Híbrido (Arte limpa + Tipografia externa): pedido explícito de zonas sem texto para edição posterior.'
      : 'Modo Arte Completa Pronta a Publicar: o prompt dirige o modelo para gerar a peça final já com tipografia nítida em português, hierarquia visual e acabamento comercial pronto para postar.',
    aspectRatio,
    safeMargins: '8% nas laterais e 6% no topo/base para leitura segura em ecrãs móveis.',
    editableLogoPreservationRule: cf.hasOriginalLogo
      ? 'Preservar integralmente o ficheiro original do logótipo (BRAND_LOGO) sem distorção, alteração de cor nem recriação inventada.'
      : 'Caso pretendas incluir um logótipo posteriormente, mantêm-se margens limpas no topo.',
    zones: archetype.zoneLayout,
    exactCopy: {
      headline,
      supportingLine,
      priceDisplay,
      promotionalBadge,
      ctaText,
      contactLine,
      addressOrTerms,
    },
  };

  return TextSafeLayoutBlueprintSchema.parse(bp);
}

/**
 * Compiles a complete, post-ready advertising visual prompt using live Gemini grounded in:
 *  1) `.agents/skills/engenharia-reversa-visual/templates/PROMPT_TEMPLATE.md` + matched benchmark examples
 *  2) `.agents/skills/pulma-commercial-ad-design/` creative direction + real `.webp` visual layout reference
 *
 * Output is a finished, self-contained artwork prompt ready to paste directly into
 * Gemini — Nano Banana or ChatGPT Images to produce a ready-to-publish social media post.
 */
export async function compileCommercialPostReadyPromptWithLiveSkill(params: {
  adapterId: string;
  adapterDisplayName: string;
  assetProfile: VerifiedAssetProfile;
  rawReferences: VisualReferenceItem[];
  archetype: InternalAdArchetype;
  creativeDirection: PulmaCreativeDirectionDoc;
  layoutBlueprint: TextSafeLayoutBlueprint;
  idea: string;
  useLiveApi?: boolean;
}): Promise<{
  promptText: string;
  skillFilesLoaded: string[];
  executedLiveGemini: boolean;
} | null> {
  const runtime = getGeminiRuntimeStatus();
  if (!runtime.configured || params.useLiveApi === false) return null;

  const cf = params.assetProfile.confirmedFacts;
  const needsLayout = params.layoutBlueprint.requiresLayoutBlueprint !== false;
  const isPostReadyNativeText =
    needsLayout && params.layoutBlueprint.textProductionMode === 'model_native_text';
  const styleRefs = getExplicitStyleReferences(params.assetProfile, params.rawReferences);
  const usingExplicitStyle = styleRefs.length > 0;

  const vreBlueprint = loadPostReadyVrePromptBlueprint({
    queryText: `${params.idea} ${cf.product?.value || ''} ${cf.service?.value || ''} ${params.archetype.namePtMz}`,
    categoryHint: params.archetype.id,
    maxExamples: 1,
  });

  // Load real `.webp` reference image from `pulma-commercial-ad-design/references/images/`
  // ONLY when user didn't attach an explicit style_reference (used strictly as layout/composition benchmark)
  const archetypeRefImg = !usingExplicitStyle
    ? loadCommercialArchetypeReferenceImage(params.archetype.id)
    : null;

  const { mediaParts: userMediaParts } = collectMediaPartsFromReferences(params.rawReferences);
  const combinedMediaParts: GeminiMediaPart[] = [
    ...userMediaParts.slice(0, 3),
    ...(archetypeRefImg ? [archetypeRefImg.mediaPart] : []),
  ];

  const skillFilesLoaded = [
    ...vreBlueprint.filesLoaded,
    ...(archetypeRefImg ? [archetypeRefImg.relativeSkillPath] : []),
  ];

  const isChatGpt = params.adapterId === 'gpt-image';

  const systemInstruction = [
    'You are PULMA AI Senior Advertising Art Director and Visual Reverse Engineering Prompt Engineer.',
    'Your mission is to output ONE complete, self-contained, agency-grade image generation prompt modeled directly after the Engenharia Reversa Visual (VRE) benchmark templates and the PULMA Commercial Ad Design reference library below.',
    '',
    'MANDATORY POST-READY ARTWORK RULES:',
    isPostReadyNativeText
      ? '- Produce a COMPLETE, FINISHED, READY-TO-PUBLISH social media poster/advertisement prompt where crisp, legible Portuguese (pt-MZ) typography, headline hierarchy, graphic badges/shapes, and visual composition are rendered DIRECTLY INSIDE THE GENERATED IMAGE.'
      : '- The user explicitly requested clean text-free framing (or pure editorial visual without poster copy): keep the composition clean without invented text.',
    '- NEVER write "crafted for hybrid post-production typesetting", "cleanly reserved for post-production headline typography", "apply externally in layout software", or "No embedded text, no generated letters" on commercial posters (unless text-free mode is active).',
    '- NEVER dump raw internal lock tag names such as "PRODUCT LOCK | SUBJECT GEOMETRY LOCK | TEXT-SAFE ZONE LOCK | BRAND LOGO LOCK | PBR MATERIAL HONESTY LOCK | NO FAKE ENGINE CLAIM LOCK" or a section titled "Preservation Locks:" into the final prompt. Express fidelity naturally in visual art-direction prose.',
    '- NEVER use banned vague buzzwords: ultra-realistic, hyper-realistic, photorealistic, stunning, masterpiece, 8k, 4k, visually stunning.',
    '- STRICT FACTUAL HONESTY: NEVER invent fake prices, fake phone numbers, fake WhatsApp numbers, fake street addresses, fake dates, or fake brand names that were NOT provided by the user. If the user gave a topic (e.g. "menu de sexta-feira") without a price or phone number, write a punchy, authentic Portuguese headline & short appetizing subheadline derived ONLY from the user request, and explicitly forbid invented prices or phone numbers in the negative constraints.',
    '- STRICT BENCHMARK ISOLATION: The VRE examples and the attached skill layout image (if any) are STRICTLY structural, compositional, typographic, and visual-craft benchmarks. NEVER copy their brand names (such as Heinz, FoodNest, Juniora, Veloura, Gather Bytes), their products, or their people into the output prompt.',
    '- SOURCE PRODUCT FIDELITY: If the user supplied a product/subject image, explicitly instruct the image generator to preserve its exact identity, geometry, packaging, colours, label, and proportions as the hero subject while placing it inside the new art-directed scene (never inherit accidental messy backgrounds or colours from user source photos).',
    '- COLOR DISCIPLINE: Follow the authorized palette hex codes provided below.',
    isChatGpt
      ? '- TARGET FORMAT (ChatGPT Images): Write cohesive, richly structured natural sections following the VRE sequence (Opening deliverable, Composition & Spatial Map, Background & Environment, Hero Subject, Text & Typography with exact Portuguese text in quotes, Graphic Elements, Color System, Camera & Lighting, Material Realism, Final Output) with clean affirmative avoidance instead of negative-prompt parameter flags.'
      : '- TARGET FORMAT (Gemini — Nano Banana): Follow the exact VRE autonomous prompt architecture (TASK & FORMAT, COMPOSITION AND SPATIAL MAP, BACKGROUND AND ENVIRONMENT, HERO SUBJECT / PRODUCT, TEXT AND TYPOGRAPHY with exact Portuguese copy in quotes, GRAPHIC ELEMENTS, COLOR SYSTEM, CAMERA AND PERSPECTIVE, LIGHTING, MATERIAL REALISM, NEGATIVE CONSTRAINTS, FINAL OUTPUT).',
    '- Output ONLY the final ready-to-copy prompt text (no preamble, no markdown fences, no commentary before or after).',
    '',
    vreBlueprint.combinedGuideText,
  ].join('\n');

  const ec = params.layoutBlueprint.exactCopy;
  const confirmedCopyLines = [
    ec.headline ? `- Confirmed headline / topic: "${ec.headline}"` : '',
    ec.supportingLine ? `- Confirmed supporting copy: "${ec.supportingLine}"` : '',
    ec.priceDisplay ? `- Confirmed price (render verbatim in prominent badge): "${ec.priceDisplay}"` : '- Confirmed price: NONE (do NOT invent any price)',
    ec.promotionalBadge ? `- Promotional badge: "${ec.promotionalBadge}"` : '',
    ec.contactLine ? `- Confirmed contact (render verbatim): "${ec.contactLine}"` : '- Confirmed contact/phone: NONE (do NOT invent any phone or WhatsApp number)',
    ec.addressOrTerms ? `- Confirmed address/terms (render verbatim): "${ec.addressOrTerms}"` : '- Confirmed address: NONE (do NOT invent any address)',
    cf.brandName?.value ? `- Confirmed brand name: "${cf.brandName.value}"` : '',
    cf.hasOriginalLogo ? '- Original brand logo was supplied by the user: preserve exact logo geometry and colours cleanly in the top header corner without redrawing or distorting it.' : '',
  ].filter(Boolean);

  const mediaNoteLines: string[] = [];
  if (userMediaParts.length > 0) {
    mediaNoteLines.push(
      `The first ${userMediaParts.length} attached image(s) are the USER'S UPLOADED SOURCE ASSET(S) (observe the real subject/dish/product accurately and preserve its exact appearance without keeping accidental cluttered backgrounds).`,
    );
  }
  if (archetypeRefImg) {
    mediaNoteLines.push(
      `The LAST attached image (${archetypeRefImg.fileName}) is a PULMA SKILL STRUCTURAL LAYOUT BENCHMARK ONLY — study its layout hierarchy, typographic boldness, lighting polish, and graphic polish, but NEVER copy its brand, product, or text.`,
    );
  }

  const userPrompt = [
    `Target destination model: ${params.adapterDisplayName}`,
    `Aspect ratio / format: ${params.layoutBlueprint.aspectRatio}`,
    `User request (Portuguese): ${params.idea}`,
    `Visual archetype direction: ${params.archetype.namePtMz} (${params.archetype.internalRefCode})`,
    `Art direction concept: ${params.creativeDirection.creativeConceptPtMz}`,
    `Composition architecture: ${params.creativeDirection.compositionArchitecture}`,
    `Authorized colour system: primary ${params.creativeDirection.canvasColourSystem.primaryBgHex}, secondary ${params.creativeDirection.canvasColourSystem.secondarySurfaceHex}, accent ${params.creativeDirection.canvasColourSystem.accentHex}. ${params.creativeDirection.canvasColourSystem.textContrastRule}`,
    `Typography style: ${params.creativeDirection.typographySystem.displayStyle} / ${params.creativeDirection.typographySystem.supportingStyle}`,
    `Lighting & camera guidance: ${params.creativeDirection.lightingAndPhotography}`,
    `Verified facts & exact Portuguese copy rules:\n${confirmedCopyLines.join('\n')}`,
    mediaNoteLines.length > 0 ? `Attached visual context:\n${mediaNoteLines.join('\n')}` : '',
    'Now write the complete, post-ready visual generation prompt following the Engenharia Reversa Visual template and benchmark craft.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const res = await invokeGeminiText({
    systemInstruction,
    userPrompt,
    mediaParts: combinedMediaParts.slice(0, 4),
  });

  if (!res.ok) {
    throwIfLiveGeminiFailed(res);
  }

  const cleaned = res.text
    .replace(/^```(?:text|markdown)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (cleaned.length < 260) {
    return null;
  }

  return {
    promptText: cleaned,
    skillFilesLoaded,
    executedLiveGemini: true,
  };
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
  if (!/\b(1:1|4:5|9:16|3:4|16:9|4:3|3:2|2:3|21:9|aspect ratio)\b/i.test(rawPrompt)) {
    diagnosedWeaknesses.push('Falta proporção/formato explícito (ex.: 4:5, 9:16 ou 1:1).');
  }
  if (!/\b(negative space|reserved|text zone|margin|layout)\b/i.test(rawPrompt)) {
    diagnosedWeaknesses.push('Falta reserva de espaço negativo para tipografia editável e logótipo.');
  }
  if (!/\b(lens|mm|lighting|softbox|key light|rim light|shadow)\b/i.test(rawPrompt)) {
    diagnosedWeaknesses.push('Falta especificação óptica de lente, iluminação e sombras de contacto.');
  }
  if (diagnosedWeaknesses.length === 0) {
    diagnosedWeaknesses.push('Prompt original carece de estrutura explícita de preservação do sujeito e clareza técnica.');
  }

  const isVideo = /\b(video|motion|clip|camera pan|dolly|stop[- ]?motion|frames?)\b/i.test(rawPrompt);
  const taskLabel = isVideo
    ? 'Vídeo / animação comercial'
    : /\b(poster|ad|advertisement|an[uú]ncio|campaign|campanha|flyer)\b/i.test(rawPrompt)
      ? 'Anúncio publicitário / cartaz comercial'
      : 'Fotografia comercial';

  const subjectRef =
    assetProfile.confirmedFacts.product?.value ||
    assetProfile.confirmedFacts.service?.value ||
    'sujeito principal';

  return {
    detectedOriginalTask: taskLabel,
    diagnosedWeaknesses,
    improvementsApplied: [
      `Substituídos termos vagos por direcção óptica, de luz e de composição concreta (${direction.archetypeName}).`,
      `Adicionada regra de preservação para "${subjectRef}" e prevenção de texto ou logótipos distorcidos.`,
      'Estruturado para o destino externo seleccionado com leitura clara e sem restrições contraditórias.',
    ],
  };
}
