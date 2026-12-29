import fs from 'node:fs';
import path from 'node:path';
import type {
  PulmaCreativeDirectionDoc,
  TextSafeLayoutBlueprint,
  UpgradedPromptInfo,
  VerifiedAssetProfile,
} from '../../../src/schemas/assetIntelligenceSchema';
import type { AspectRatioOption } from '../../../src/types/pulma';

export type ActiveModelAdapterId = 'nano-banana' | 'gpt-image' | 'google-flow-veo';

export interface ConfigurableModelAdapter {
  adapterId: ActiveModelAdapterId;
  displayName: string;
  vendor: string;
  category: 'video' | 'image';
  officialUrl: string;
  supportedRatios: AspectRatioOption[];
  maxDurationSec?: number;
  verifiedCapabilities: {
    supportsMultiAssetReference: boolean;
    supportsNegativeChannel: boolean;
    supportsStartEndFrames: boolean;
    supportsNativeAudioCues: boolean;
    reliableExactTypography: boolean;
  };
  frameworkStatus:
    | 'pulma_verified_baseline'
    | 'pulma_configurable_baseline'
    | 'owner_custom_template';
  honestCapabilityNotePtMz: string;
  templateConfig: {
    sectionOrder: string[];
    wrapperFormat: 'structured_blocks' | 'natural_prose' | 'vector_trajectory';
    negativeDelivery: 'separate_channel' | 'inline_affirmative_avoidance';
    hybridTextZoneInstruction: string;
    customHeaderTemplate?: string;
    customFooterTemplate?: string;
  };
}

function getAdapterOverrideFile(): string {
  const baseDir = process.env.PULMA_DATA_DIR?.trim()
    ? path.resolve(process.env.PULMA_DATA_DIR.trim())
    : path.resolve(process.cwd(), 'server', 'data');
  return path.join(baseDir, 'model-adapters.json');
}

/**
 * Active destination catalogue strictly consolidated to ONLY the 3 official destinations:
 *  - Image: Gemini — Nano Banana (`nano-banana`), ChatGPT Images (`gpt-image`)
 *  - Video: Google Flow — Veo (`google-flow-veo`)
 */
const DEFAULT_ADAPTERS: ConfigurableModelAdapter[] = [
  {
    adapterId: 'nano-banana',
    displayName: 'Gemini — Nano Banana',
    vendor: 'Google',
    category: 'image',
    officialUrl: 'https://gemini.google.com',
    supportedRatios: ['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9'],
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: true,
      supportsStartEndFrames: false,
      supportsNativeAudioCues: false,
      reliableExactTypography: true,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz:
      'Optimizado para Gemini — Nano Banana (arte pronta a publicar com tipografia integrada, fotografia comercial e fidelidade de produto).',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'asset_roles',
        'composition',
        'subject_direction',
        'text_and_typography',
        'graphic_elements',
        'palette',
        'lighting',
        'final_output',
      ],
      wrapperFormat: 'structured_blocks',
      negativeDelivery: 'separate_channel',
      hybridTextZoneInstruction:
        'Leave the designated upper headline and lower footer areas clean and unobstructed without embedded lettering so copy can be added manually later.',
    },
  },
  {
    adapterId: 'gpt-image',
    displayName: 'ChatGPT Images',
    vendor: 'OpenAI',
    category: 'image',
    officialUrl: 'https://chatgpt.com',
    supportedRatios: ['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9'],
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: false,
      supportsStartEndFrames: false,
      supportsNativeAudioCues: false,
      reliableExactTypography: true,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz:
      'Optimizado para ChatGPT Images (arte final pronta a publicar com tipografia nítida em português e direcção visual editorial).',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'asset_roles',
        'composition',
        'subject_direction',
        'text_and_typography',
        'graphic_elements',
        'palette',
        'lighting',
        'final_output',
      ],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'inline_affirmative_avoidance',
      hybridTextZoneInstruction:
        'Leave the designated headline and footer bands visually calm and unobstructed without embedded lettering so copy can be added manually later.',
    },
  },
  {
    adapterId: 'google-flow-veo',
    displayName: 'Google Flow — Veo',
    vendor: 'Google',
    category: 'video',
    officialUrl: 'https://labs.google/fx/tools/flow',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 8,
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: true,
      supportsStartEndFrames: true,
      supportsNativeAudioCues: true,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz:
      'Optimizado para Google Flow — Veo (sequências até 8s, referência First Frame e pistas sonoras).',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'asset_roles',
        'subject_direction',
        'composition',
        'motion_and_lighting',
        'text_safe_zone',
      ],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'separate_channel',
      hybridTextZoneInstruction:
        'Keep the framing clean and cinematic without garbled motion text or accidental synthetic watermarks.',
    },
  },
];

const LEGACY_ADAPTER_MAP: Record<string, ActiveModelAdapterId> = {
  'nano-banana': 'nano-banana',
  'gpt-image': 'gpt-image',
  'google-flow-veo': 'google-flow-veo',
  'kling-ai': 'google-flow-veo',
  seedance: 'google-flow-veo',
  'runway-gen3': 'google-flow-veo',
  runway: 'google-flow-veo',
  'midjourney-v7': 'nano-banana',
  'flux-pro': 'nano-banana',
  'meta-ai': 'nano-banana',
};

export function normalizeAdapterId(adapterId?: string | null): ActiveModelAdapterId {
  if (!adapterId) return 'nano-banana';
  return LEGACY_ADAPTER_MAP[adapterId.trim().toLowerCase()] ?? 'nano-banana';
}

function loadCustomOverrides(): Record<string, Partial<ConfigurableModelAdapter['templateConfig']>> {
  try {
    const file = getAdapterOverrideFile();
    if (!fs.existsSync(file)) return {};
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function listModelAdapters(): ConfigurableModelAdapter[] {
  const overrides = loadCustomOverrides();
  return DEFAULT_ADAPTERS.map((base) => {
    const ov = overrides[base.adapterId];
    if (!ov) return base;
    return {
      ...base,
      frameworkStatus: 'owner_custom_template',
      templateConfig: {
        ...base.templateConfig,
        ...ov,
      },
    };
  });
}

export function getModelAdapter(adapterId: string): ConfigurableModelAdapter {
  const normalized = normalizeAdapterId(adapterId);
  const all = listModelAdapters();
  return all.find((a) => a.adapterId === normalized) ?? all[0];
}

export function updateModelAdapterTemplate(
  adapterId: string,
  patch: Partial<ConfigurableModelAdapter['templateConfig']>,
): ConfigurableModelAdapter | null {
  const base = DEFAULT_ADAPTERS.find((a) => a.adapterId === adapterId);
  if (!base) return null;
  const file = getAdapterOverrideFile();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const current = loadCustomOverrides();
  current[adapterId] = {
    ...(current[adapterId] || {}),
    ...patch,
  };
  fs.writeFileSync(file, JSON.stringify(current, null, 2), 'utf8');
  return getModelAdapter(adapterId);
}

function isSyntheticSubjectName(text: string): boolean {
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

function deriveHonestSubjectLabel(
  assetProfile: VerifiedAssetProfile,
  userIdea?: string,
): { label: string; isConfirmedProduct: boolean } {
  const cf = assetProfile.confirmedFacts;
  if (cf.product?.value?.trim()) {
    return { label: cf.product.value.trim(), isConfirmedProduct: true };
  }
  if (cf.service?.value?.trim()) {
    return { label: cf.service.value.trim(), isConfirmedProduct: false };
  }
  const cleanIdea = (userIdea || '')
    .replace(/\/[a-z0-9_-]+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleanIdea.length >= 3 && !isSyntheticSubjectName(cleanIdea)) {
    return {
      label: cleanIdea.length > 160 ? `${cleanIdea.slice(0, 157)}…` : cleanIdea,
      isConfirmedProduct: false,
    };
  }
  if (assetProfile.assets.length > 0 && !isSyntheticSubjectName(assetProfile.assets[0].fileName)) {
    const cleanFileName = assetProfile.assets[0].fileName
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    if (cleanFileName.length >= 3) {
      return {
        label: cleanFileName,
        isConfirmedProduct: false,
      };
    }
  }
  return { label: 'visual subject from the attached reference', isConfirmedProduct: false };
}

function derivePostReadyHeadlineFromIdea(
  layoutBlueprint: TextSafeLayoutBlueprint,
  userIdea?: string,
): string {
  const rawCandidate = layoutBlueprint.exactCopy.headline?.trim() || userIdea || '';
  const cleaned = rawCandidate
    .replace(/(?:^|\s)\/[a-z0-9_-]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /^(?:cria(?:r)?|gera(?:r)?|faz(?:er)?|prepara(?:r)?|quero|monte|montar)\s+(?:uma?\s+)?(?:arte|post|publica[çc][ãa]o|cartaz|an[úu]ncio|campanha|flyer|imagem)?\s*(?:\d+:\d+\s*)?(?:para\s+)?(?:promover\s+|divulgar\s+|anunciar\s+)?(?:o\s+|a\s+|os\s+|as\s+)?/i,
      '',
    )
    .replace(/,\s*\d[\d.,\s]*(?:mt|mzn|meticais|usd|\$|€)\b/gi, '')
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length >= 3 && cleaned.length <= 76 && !isSyntheticSubjectName(cleaned)) {
    return cleaned.toUpperCase();
  }
  return layoutBlueprint.exactCopy.headline?.trim() || '';
}

export function compilePromptWithModelAdapter(params: {
  adapterId: string;
  assetProfile: VerifiedAssetProfile;
  creativeDirection: PulmaCreativeDirectionDoc;
  layoutBlueprint: TextSafeLayoutBlueprint;
  upgradedPromptInfo: UpgradedPromptInfo | null;
  userIdea?: string;
}): {
  targetAdapterId: string;
  targetAdapterName: string;
  frameworkStatus: ConfigurableModelAdapter['frameworkStatus'];
  promptText: string;
  negativePromptText: string;
  assetRoleBindings: string[];
  executionNotesPtMz: string[];
} {
  const { adapterId, assetProfile, creativeDirection, layoutBlueprint, userIdea } = params;
  const adapter = getModelAdapter(adapterId);
  const cf = assetProfile.confirmedFacts;
  const uninspectedSet = new Set(assetProfile.uninspectedAssetNames || []);
  const { label: subjectLabel, isConfirmedProduct } = deriveHonestSubjectLabel(
    assetProfile,
    userIdea,
  );
  const needsLayout = layoutBlueprint.requiresLayoutBlueprint !== false;
  const isPostReadyNativeText =
    needsLayout &&
    adapter.category === 'image' &&
    layoutBlueprint.textProductionMode === 'model_native_text';

  // Explicit, honest binding per uploaded asset without fabricating uninspected packaging details
  const assetRoleBindings: string[] = assetProfile.assets.map((asset, idx) => {
    const label = `Reference ${String.fromCharCode(65 + idx)} (${asset.fileName})`;
    if (asset.usageMode === 'style_reference') {
      return `${label}: authorized visual style reference only (lighting, color mood, and atmosphere; do not copy its subject or brand).`;
    }
    if (asset.category === 'BRAND_LOGO') {
      return `${label}: original brand logo (preserve exact logo geometry, proportions, and authentic brand colours cleanly in the top header corner without redrawing or distorting it).`;
    }
    if (asset.category === 'EXISTING_ADVERTISEMENT') {
      return `${label}: factual source visual (reuse only verified information; ignore old background colours, layout, and styling).`;
    }
    if (
      asset.category === 'PRICE_LIST' ||
      asset.category === 'PRODUCT_CATALOG' ||
      asset.category === 'CONTACT_INFORMATION' ||
      asset.category === 'BUSINESS_DOCUMENT'
    ) {
      return `${label}: factual reference document (render only the verified copy/prices cleanly in the poster typography; do not imitate the document layout).`;
    }
    if (
      asset.category === 'PRODUCT_IMAGE' &&
      (isConfirmedProduct || (!uninspectedSet.has(asset.fileName) && asset.detectedPackagingTraits.length > 0))
    ) {
      return `${label}: source product photo (preserve exact identity, packaging, shape, colours, label, and proportions as the hero subject; replace accidental photo background).`;
    }
    return `${label}: uploaded source visual (preserve the real subject and visual intent of this attached image without inventing unverified packaging, labels, or details; ignore accidental background clutter).`;
  });

  const negItems = isPostReadyNativeText
    ? [
        'misspelled Portuguese words',
        'garbled letters',
        'invented prices or fake phone numbers',
        'fake brand logos',
        'watermarks',
        ...(isConfirmedProduct ? ['distorted packaging', 'altered label geometry', 'duplicate products'] : []),
        'cluttered typography overlapping the hero subject',
        'plastic flat surfaces',
      ]
    : [
        'invented text',
        'garbled letters',
        'fake logos',
        'watermarks',
        ...(isConfirmedProduct ? ['distorted packaging', 'altered label geometry', 'duplicate products'] : []),
        ...(needsLayout ? ['cluttered background behind reserved text zones'] : ['visual clutter']),
      ];
  const negativePromptText = Array.from(new Set(negItems)).join(', ');

  const dedupedPreservationRules = Array.from(
    new Set(
      creativeDirection.productAndLogoPreservationRules
        .map((r) => r.trim())
        .filter(Boolean),
    ),
  );

  // Build integrated post-ready Portuguese typography & graphic layer directives (strictly factual)
  const posterHeadline = isPostReadyNativeText
    ? derivePostReadyHeadlineFromIdea(layoutBlueprint, userIdea)
    : '';
  const ec = layoutBlueprint.exactCopy;
  const typographyLines: string[] = [];
  const graphicElementLines: string[] = [];

  if (isPostReadyNativeText) {
    if (posterHeadline) {
      typographyLines.push(
        `Main headline in crisp, high-contrast Portuguese typography positioned in the upper focal band (${creativeDirection.typographySystem.displayStyle}): "${posterHeadline}".`,
      );
    }
    if (ec.supportingLine) {
      typographyLines.push(
        `Supporting detail line rendered cleanly below the headline (${creativeDirection.typographySystem.supportingStyle}): "${ec.supportingLine}".`,
      );
    }
    if (ec.priceDisplay) {
      typographyLines.push(
        `Prominent price callout rendered with crisp bold tabular numerals: "${ec.priceDisplay}".`,
      );
      graphicElementLines.push(
        `High-contrast accent price badge (${creativeDirection.canvasColourSystem.accentHex}) framing "${ec.priceDisplay}" cleanly without covering the hero subject.`,
      );
    }
    if (ec.promotionalBadge) {
      graphicElementLines.push(
        `Compact accent ribbon or pill badge reading "${ec.promotionalBadge}" placed near the upper headline.`,
      );
    }
    if (ec.ctaText && ec.contactLine) {
      typographyLines.push(
        `Bottom call-to-action strip rendering exact verified text: "${ec.ctaText} · ${ec.contactLine}".`,
      );
      graphicElementLines.push(
        `Clean grounded bottom CTA bar anchoring "${ec.ctaText}" and "${ec.contactLine}" with crisp legibility.`,
      );
    } else if (ec.contactLine) {
      typographyLines.push(
        `Grounded footer contact line rendering exact verified contact: "${ec.contactLine}".`,
      );
    }
    if (ec.addressOrTerms) {
      typographyLines.push(`Small discreet footer line: "${ec.addressOrTerms}".`);
    }
    if (cf.hasOriginalLogo) {
      graphicElementLines.push(
        'Preserve the supplied original brand logo cleanly in the top header corner with clear breathing margin; do not alter its shapes or colours.',
      );
    }
    if (typographyLines.length === 0) {
      typographyLines.push(
        `Clean poster-grade Portuguese headline hierarchy (${creativeDirection.typographySystem.displayStyle}) matching the visual concept, with zero fabricated prices, addresses, or phone numbers.`,
      );
    }
  }

  const sectionContent: Record<string, string> = {
    deliverable:
      adapter.category === 'video'
        ? `Commercial video frame (${layoutBlueprint.aspectRatio}) directed in the "${creativeDirection.archetypeName}" visual style.`
        : isPostReadyNativeText
          ? `Create a complete, ready-to-publish ${layoutBlueprint.aspectRatio} commercial social media poster directed in the "${creativeDirection.archetypeName}" visual style, combining photographic hero realism with crisp, fully integrated Portuguese typography and graphic hierarchy.`
          : needsLayout
            ? `Commercial key visual (${layoutBlueprint.aspectRatio}) directed in the "${creativeDirection.archetypeName}" visual style.`
            : `Visual composition (${layoutBlueprint.aspectRatio}) directed in the "${creativeDirection.archetypeName}" visual style.`,
    asset_roles: assetRoleBindings.length > 0 ? assetRoleBindings.join(' ') : '',
    composition: needsLayout
      ? `${creativeDirection.compositionArchitecture} Safe margins: ${layoutBlueprint.safeMargins}`
      : creativeDirection.compositionArchitecture,
    subject_direction: [
      `Primary subject: ${subjectLabel}.`,
      ...dedupedPreservationRules,
    ].join(' '),
    text_and_typography: isPostReadyNativeText
      ? typographyLines.join(' ')
      : needsLayout
        ? adapter.templateConfig.hybridTextZoneInstruction
        : '',
    graphic_elements: isPostReadyNativeText && graphicElementLines.length > 0
      ? graphicElementLines.join(' ')
      : '',
    palette: `Background tone ${creativeDirection.canvasColourSystem.primaryBgHex}, secondary surface ${creativeDirection.canvasColourSystem.secondarySurfaceHex}, focal accent ${creativeDirection.canvasColourSystem.accentHex}. ${creativeDirection.canvasColourSystem.textContrastRule}`,
    lighting: creativeDirection.lightingAndPhotography,
    motion_and_lighting: `Controlled camera movement anchored on the primary subject with consistent directional lighting and material fidelity. ${creativeDirection.lightingAndPhotography}`,
    text_safe_zone:
      !isPostReadyNativeText && needsLayout ? adapter.templateConfig.hybridTextZoneInstruction : '',
    final_output: isPostReadyNativeText
      ? `A finished, agency-grade ${layoutBlueprint.aspectRatio} advertising visual ready to publish directly on social media, with crisp Portuguese spelling, authentic surface textures, grounded shadows, and zero invented prices, phone numbers, or synthetic watermarks.`
      : '',
  };

  let promptText = '';
  const activeSections = adapter.templateConfig.sectionOrder.filter(
    (key) => Boolean(sectionContent[key]?.trim()),
  );

  if (adapter.templateConfig.wrapperFormat === 'structured_blocks') {
    const blocks = activeSections.map((key) => {
      const heading = key.replace(/_/g, ' ').toUpperCase();
      return `${heading}:\n${sectionContent[key]}`;
    });
    promptText = [
      adapter.templateConfig.customHeaderTemplate ||
        `TARGET: ${adapter.displayName.toUpperCase()} (${layoutBlueprint.aspectRatio})`,
      ...blocks,
      `NEGATIVE CONSTRAINTS:\n${negativePromptText}.`,
      adapter.templateConfig.customFooterTemplate || '',
    ]
      .filter(Boolean)
      .join('\n\n');
  } else {
    const paragraphs = activeSections.map((key) => sectionContent[key]).filter(Boolean);
    promptText = [
      adapter.templateConfig.customHeaderTemplate || '',
      ...paragraphs,
      adapter.templateConfig.customFooterTemplate || '',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  const executionNotesPtMz: string[] = [adapter.honestCapabilityNotePtMz];
  if (assetProfile.assets.some((a) => a.usageMode === 'source_material')) {
    executionNotesPtMz.push(
      'Anexa o teu material de origem na plataforma externa antes de executar o prompt.',
    );
  }
  if (cf.hasOriginalLogo) {
    executionNotesPtMz.push(
      'Se quiseres 100% de fidelidade vectorial no logótipo, podes também sobrepor o ficheiro original após gerar.',
    );
  } else if (isPostReadyNativeText) {
    executionNotesPtMz.push(
      'Prompt pronto a gerar uma arte completa para publicar directamente nas redes sociais.',
    );
  }
  if (!adapter.supportedRatios.includes(layoutBlueprint.aspectRatio)) {
    executionNotesPtMz.push(
      `Nota: ${adapter.displayName} suporta por padrão ${adapter.supportedRatios.join(', ')}. Confirma o formato ${layoutBlueprint.aspectRatio} antes de gerar.`,
    );
  }

  return {
    targetAdapterId: adapter.adapterId,
    targetAdapterName: adapter.displayName,
    frameworkStatus: adapter.frameworkStatus,
    promptText,
    negativePromptText,
    assetRoleBindings,
    executionNotesPtMz,
  };
}
