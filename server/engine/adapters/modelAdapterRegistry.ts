import fs from 'node:fs';
import path from 'node:path';
import type {
  PulmaCreativeDirectionDoc,
  TextSafeLayoutBlueprint,
  UpgradedPromptInfo,
  VerifiedAssetProfile,
} from '../../../src/schemas/assetIntelligenceSchema';
import type { AspectRatioOption } from '../../../src/types/pulma';

export interface ConfigurableModelAdapter {
  adapterId: string;
  displayName: string;
  vendor: string;
  category: 'video' | 'image';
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

const ADAPTER_OVERRIDE_FILE = path.resolve(
  process.cwd(),
  'server',
  'data',
  'model-adapters.json',
);

const DEFAULT_ADAPTERS: ConfigurableModelAdapter[] = [
  {
    adapterId: 'google-flow-veo',
    displayName: 'Google Flow',
    vendor: 'Google',
    category: 'video',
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
      'Perfil base verificável para Google Flow / Veo (clips curtos até 8s, referência First Frame/Ingredients e pistas sonoras). Template preparado para futura actualização do proprietário.',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'asset_roles',
        'product_preservation',
        'composition',
        'motion_and_lighting',
        'text_safe_zone',
      ],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'separate_channel',
      hybridTextZoneInstruction:
        'Keep reserved negative-space text zones completely blank and free of AI-generated letters, prices, or fake logos.',
    },
  },
  {
    adapterId: 'seedance',
    displayName: 'Seedance',
    vendor: 'ByteDance / Seed',
    category: 'video',
    supportedRatios: ['16:9', '9:16', '1:1', '4:5'],
    maxDurationSec: 10,
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: false,
      supportsStartEndFrames: true,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_configurable_baseline',
    honestCapabilityNotePtMz:
      'Adaptador configurável preparado para Seedance sem sintaxe proprietária inventada. Aguarda template definitivo do proprietário.',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'product_preservation',
        'composition',
        'motion_and_lighting',
        'text_safe_zone',
      ],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'inline_affirmative_avoidance',
      hybridTextZoneInstruction:
        'Maintain uncluttered solid-toned negative space in the layout zones reserved for external logo and Portuguese typesetting; render zero embedded lettering.',
    },
  },
  {
    adapterId: 'kling-ai',
    displayName: 'Kling',
    vendor: 'Kuaishou',
    category: 'video',
    supportedRatios: ['16:9', '9:16', '1:1'],
    maxDurationSec: 10,
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: true,
      supportsStartEndFrames: true,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz:
      'Perfil orientado a trajectória física de movimento e ancoragem Start/End Frame (sem campo de áudio no prompt principal).',
    templateConfig: {
      sectionOrder: [
        'product_preservation',
        'motion_and_lighting',
        'composition',
        'text_safe_zone',
      ],
      wrapperFormat: 'vector_trajectory',
      negativeDelivery: 'separate_channel',
      hybridTextZoneInstruction:
        'Preserve clean unobstructed typography zones across the entire clip duration with no rendered text or synthetic brand marks.',
    },
  },
  {
    adapterId: 'nano-banana',
    displayName: 'Nano Banana',
    vendor: 'Google / Studio',
    category: 'image',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: true,
      supportsStartEndFrames: false,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz:
      'Perfil multi-referência para fotografia comercial e preservação de produto/embalagem com modo híbrido de texto seguro.',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'asset_roles',
        'product_preservation',
        'composition',
        'palette',
        'lighting',
        'text_safe_zone',
      ],
      wrapperFormat: 'structured_blocks',
      negativeDelivery: 'separate_channel',
      hybridTextZoneInstruction:
        'MODE B (HYBRID ARTWORK): Do NOT generate any letters, words, prices, phone numbers, watermarks, or fake logos anywhere inside the image. Leave the specified header, headline, price badge, and CTA zones cleanly shaded and unobstructed for exact external typesetting.',
    },
  },
  {
    adapterId: 'gpt-image',
    displayName: 'GPT Image',
    vendor: 'OpenAI',
    category: 'image',
    supportedRatios: ['1:1', '4:5', '9:16', '16:9'],
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: false,
      supportsStartEndFrames: false,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_configurable_baseline',
    honestCapabilityNotePtMz:
      'Adaptador configurável preparado para GPT Image sem regras proprietárias inventadas. Aguarda template definitivo do proprietário.',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'asset_roles',
        'product_preservation',
        'composition',
        'palette',
        'lighting',
        'text_safe_zone',
      ],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'inline_affirmative_avoidance',
      hybridTextZoneInstruction:
        'Keep the designated header, headline, price callout, and footer areas visually clean and completely empty of any generated text, numerals, or brand logos so exact Portuguese copy and original logo files can be placed reliably in layout software.',
    },
  },
  {
    adapterId: 'meta-ai',
    displayName: 'Meta AI',
    vendor: 'Meta',
    category: 'image',
    supportedRatios: ['1:1', '4:5', '9:16', '16:9'],
    verifiedCapabilities: {
      supportsMultiAssetReference: false,
      supportsNegativeChannel: false,
      supportsStartEndFrames: false,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_configurable_baseline',
    honestCapabilityNotePtMz:
      'Adaptador configurável preparado para Meta AI (prosa afirmativa directa sem flags CLI não verificadas). Aguarda template definitivo do proprietário.',
    templateConfig: {
      sectionOrder: [
        'deliverable',
        'product_preservation',
        'composition',
        'palette',
        'lighting',
        'text_safe_zone',
      ],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'inline_affirmative_avoidance',
      hybridTextZoneInstruction:
        'Keep clean negative-space bands reserved for external typography and original brand logo placement, with zero embedded lettering or symbols.',
    },
  },
  {
    adapterId: 'runway-gen3',
    displayName: 'Runway Gen-3 Alpha',
    vendor: 'Runway',
    category: 'video',
    supportedRatios: ['16:9', '9:16'],
    maxDurationSec: 10,
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: false,
      supportsStartEndFrames: true,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz: 'Perfil camera-first afirmativo sem canal negativo dedicado.',
    templateConfig: {
      sectionOrder: ['motion_and_lighting', 'product_preservation', 'composition', 'text_safe_zone'],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'inline_affirmative_avoidance',
      hybridTextZoneInstruction: 'Keep clean uninterrupted negative space for post-production titles and logo.',
    },
  },
  {
    adapterId: 'midjourney-v7',
    displayName: 'Midjourney v7',
    vendor: 'Midjourney',
    category: 'image',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    verifiedCapabilities: {
      supportsMultiAssetReference: true,
      supportsNegativeChannel: true,
      supportsStartEndFrames: false,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz: 'Perfil fotográfico compacto com parâmetros `--ar` e `--no` finais.',
    templateConfig: {
      sectionOrder: ['deliverable', 'product_preservation', 'composition', 'palette', 'lighting', 'text_safe_zone'],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'separate_channel',
      hybridTextZoneInstruction: 'clean empty negative space zones for external logo and typography, no embedded text',
    },
  },
  {
    adapterId: 'flux-pro',
    displayName: 'Flux 1.1 Pro',
    vendor: 'Black Forest Labs',
    category: 'image',
    supportedRatios: ['9:16', '4:5', '1:1', '16:9'],
    verifiedCapabilities: {
      supportsMultiAssetReference: false,
      supportsNegativeChannel: false,
      supportsStartEndFrames: false,
      supportsNativeAudioCues: false,
      reliableExactTypography: false,
    },
    frameworkStatus: 'pulma_verified_baseline',
    honestCapabilityNotePtMz: 'Perfil de prosa espacial descritiva sem canal negativo dedicado.',
    templateConfig: {
      sectionOrder: ['deliverable', 'product_preservation', 'composition', 'palette', 'lighting', 'text_safe_zone'],
      wrapperFormat: 'natural_prose',
      negativeDelivery: 'inline_affirmative_avoidance',
      hybridTextZoneInstruction: 'Leave clean matte negative space in the reserved typography zones with zero embedded lettering.',
    },
  },
];

function loadCustomOverrides(): Record<string, Partial<ConfigurableModelAdapter['templateConfig']>> {
  try {
    if (!fs.existsSync(ADAPTER_OVERRIDE_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(ADAPTER_OVERRIDE_FILE, 'utf8'));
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
  const all = listModelAdapters();
  return all.find((a) => a.adapterId === adapterId) ?? all.find((a) => a.adapterId === 'nano-banana') ?? all[0];
}

export function updateModelAdapterTemplate(
  adapterId: string,
  patch: Partial<ConfigurableModelAdapter['templateConfig']>,
): ConfigurableModelAdapter | null {
  const base = DEFAULT_ADAPTERS.find((a) => a.adapterId === adapterId);
  if (!base) return null;
  const dir = path.dirname(ADAPTER_OVERRIDE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const current = loadCustomOverrides();
  current[adapterId] = {
    ...(current[adapterId] || {}),
    ...patch,
  };
  fs.writeFileSync(ADAPTER_OVERRIDE_FILE, JSON.stringify(current, null, 2), 'utf8');
  return getModelAdapter(adapterId);
}

export function compilePromptWithModelAdapter(params: {
  adapterId: string;
  assetProfile: VerifiedAssetProfile;
  creativeDirection: PulmaCreativeDirectionDoc;
  layoutBlueprint: TextSafeLayoutBlueprint;
  upgradedPromptInfo: UpgradedPromptInfo | null;
}): {
  targetAdapterId: string;
  targetAdapterName: string;
  frameworkStatus: ConfigurableModelAdapter['frameworkStatus'];
  promptText: string;
  negativePromptText: string;
  assetRoleBindings: string[];
  executionNotesPtMz: string[];
} {
  const { adapterId, assetProfile, creativeDirection, layoutBlueprint } = params;
  const adapter = getModelAdapter(adapterId);
  const cf = assetProfile.confirmedFacts;
  const subjectName = cf.product?.value || cf.service?.value || 'the supplied hero product';

  // Explicit binding per uploaded asset so model never confuses Source Material with Style Reference
  const assetRoleBindings: string[] = assetProfile.assets.map((asset, idx) => {
    const label = `Asset ${String.fromCharCode(65 + idx)} (${asset.fileName})`;
    if (asset.usageMode === 'style_reference') {
      return `${label} = AUTHORIZED VISUAL STYLE REFERENCE ONLY (lighting, colour mood, and atmosphere principles; do not copy its subject or brand).`;
    }
    if (asset.category === 'BRAND_LOGO') {
      return `${label} = ORIGINAL BRAND LOGO (preserve unchanged in external layout editor; do NOT regenerate or distort this mark via AI).`;
    }
    if (asset.category === 'EXISTING_ADVERTISEMENT') {
      return `${label} = FACTUAL SOURCE POSTER (extracted commercial facts only; strictly IGNORE its old background colours, layout, fonts, and graphic style).`;
    }
    if (asset.category === 'PRICE_LIST' || asset.category === 'PRODUCT_CATALOG' || asset.category === 'CONTACT_INFORMATION' || asset.category === 'BUSINESS_DOCUMENT') {
      return `${label} = FACTUAL COMMERCIAL DOCUMENT (verified copy/prices placed externally in layout stage; do NOT copy document look).`;
    }
    return `${label} = SOURCE PRODUCT / SUBJECT PHOTO (preserve exact identity, packaging, shape, colours, label, and proportions as the hero subject; IGNORE accidental photo background).`;
  });

  if (assetRoleBindings.length === 0) {
    assetRoleBindings.push(
      `No source image attached — compose original commercial visual centered on "${subjectName}".`,
    );
  }

  const negItems = [
    'invented text',
    'garbled letters',
    'misspelled Portuguese words',
    'fake logo',
    'distorted packaging',
    'altered label geometry',
    'watermarks',
    'duplicate products',
    'cluttered background behind reserved text zones',
  ];
  const negativePromptText = negItems.join(', ');

  const sectionContent: Record<string, string> = {
    deliverable: `Commercial advertising ${adapter.category === 'video' ? 'video sequence frame' : 'key visual'} in ${layoutBlueprint.aspectRatio} vertical/editorial format built on the PULMA "${creativeDirection.archetypeName}" art direction.`,
    asset_roles: assetRoleBindings.join(' '),
    product_preservation: [
      `Hero subject: ${subjectName}.`,
      ...creativeDirection.productAndLogoPreservationRules,
    ].join(' '),
    composition: `${creativeDirection.compositionArchitecture} Safe margins: ${layoutBlueprint.safeMargins}`,
    palette: `Studio canvas background ${creativeDirection.canvasColourSystem.primaryBgHex}, secondary support plane ${creativeDirection.canvasColourSystem.secondarySurfaceHex}, focal graphic accent ${creativeDirection.canvasColourSystem.accentHex}. Source style origin: ${creativeDirection.styleSource === 'explicit_user_style_reference' ? 'explicitly designated user style reference' : 'PULMA internal creative knowledge library'}.`,
    lighting: creativeDirection.lightingAndPhotography,
    motion_and_lighting: `Controlled commercial camera movement anchored on the hero subject, maintaining consistent directional lighting and texture fidelity. ${creativeDirection.lightingAndPhotography}`,
    text_safe_zone: adapter.templateConfig.hybridTextZoneInstruction,
  };

  let promptText = '';
  if (adapter.templateConfig.wrapperFormat === 'structured_blocks') {
    const blocks = adapter.templateConfig.sectionOrder.map((key) => {
      const heading = key.replace(/_/g, ' ').toUpperCase();
      return `[${heading}]\n${sectionContent[key] || ''}`;
    });
    promptText = [
      adapter.templateConfig.customHeaderTemplate || `TARGET MODEL: ${adapter.displayName.toUpperCase()} (${layoutBlueprint.aspectRatio})`,
      ...blocks,
      adapter.templateConfig.customFooterTemplate || '',
    ]
      .filter(Boolean)
      .join('\n\n');
  } else if (adapter.templateConfig.wrapperFormat === 'vector_trajectory') {
    promptText = [
      `[SUBJECT LOCK] ${sectionContent.product_preservation}`,
      `[MOTION & LIGHTING VECTOR] ${sectionContent.motion_and_lighting}`,
      `[COMPOSITION] ${sectionContent.composition}`,
      `[TEXT-SAFE ZONE] ${sectionContent.text_safe_zone}`,
    ].join('\n\n');
  } else {
    const sentences = adapter.templateConfig.sectionOrder
      .map((key) => sectionContent[key])
      .filter(Boolean);
    if (adapter.adapterId === 'midjourney-v7') {
      promptText = `${sentences.join(' ')} --ar ${layoutBlueprint.aspectRatio} --no text, letters, logos, watermark, cluttered background`;
    } else {
      promptText = [
        adapter.templateConfig.customHeaderTemplate || '',
        ...sentences,
        adapter.templateConfig.customFooterTemplate || '',
      ]
        .filter(Boolean)
        .join('\n\n');
    }
  }

  const executionNotesPtMz: string[] = [
    adapter.honestCapabilityNotePtMz,
    'Anexa primeiro o activo do produto real como sujeito principal antes de executar.',
    cf.hasOriginalLogo
      ? 'Não peças à IA para desenhar o logótipo: aplica o ficheiro original sobre a zona reservada no editor.'
      : 'Aplica toda a copy exacta em português (Moçambique) sobre as zonas limpas usando o Mapa de Layout.',
  ];
  if (!adapter.supportedRatios.includes(layoutBlueprint.aspectRatio)) {
    executionNotesPtMz.push(
      `Atenção: ${adapter.displayName} declara suporte padrão para ${adapter.supportedRatios.join(', ')}. Confirma o suporte a ${layoutBlueprint.aspectRatio} antes de gerar.`,
    );
  }
  if (adapter.templateConfig.negativeDelivery === 'separate_channel') {
    executionNotesPtMz.push(
      'Cola o bloco de Restrições Negativas no campo dedicado da plataforma externa.',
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
