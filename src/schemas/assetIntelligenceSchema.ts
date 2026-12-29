import { z } from 'zod';

/**
 * Architectural separation schemas (DOM-free for Node + Browser compatibility).
 *
 * SOURCE MATERIAL (User-Uploaded Assets):
 *   Factual extraction only — product, service, brand, logo, prices, contacts,
 *   addresses, marketing copy, packaging. Never auto-extracted as art direction.
 *
 * STYLE REFERENCE (Explicit User Opt-In):
 *   Allowed only when `usageMode === 'style_reference'`.
 */

export const AssetClassificationCategorySchema = z.enum([
  'PRODUCT_IMAGE',
  'SERVICE_IMAGE',
  'BRAND_LOGO',
  'EXISTING_ADVERTISEMENT',
  'PRICE_LIST',
  'BUSINESS_DOCUMENT',
  'PRODUCT_CATALOG',
  'CONTACT_INFORMATION',
  'OTHER_SUPPORTING_ASSET',
]);
export type AssetClassificationCategory = z.infer<typeof AssetClassificationCategorySchema>;

export const ASSET_CATEGORY_LABELS_PT: Record<AssetClassificationCategory, string> = {
  PRODUCT_IMAGE: 'Imagem de Produto',
  SERVICE_IMAGE: 'Imagem de Serviço',
  BRAND_LOGO: 'Logótipo da Marca',
  EXISTING_ADVERTISEMENT: 'Anúncio Existente (Material Factual)',
  PRICE_LIST: 'Tabela de Preços',
  BUSINESS_DOCUMENT: 'Documento Comercial',
  PRODUCT_CATALOG: 'Catálogo de Produtos',
  CONTACT_INFORMATION: 'Informação de Contacto',
  OTHER_SUPPORTING_ASSET: 'Outro Material de Apoio',
};

export const AssetUsageModeSchema = z.enum(['source_material', 'style_reference']);
export type AssetUsageMode = z.infer<typeof AssetUsageModeSchema>;

export const ConfirmedFactFieldSchema = z.object({
  value: z.string().min(1),
  confidence: z.number().min(0).max(1),
  sourceAssetId: z.string().min(1),
  evidence: z.string().min(1),
});
export type ConfirmedFactField = z.infer<typeof ConfirmedFactFieldSchema>;

export const InferredFactItemSchema = z.object({
  field: z.string().min(1),
  possibleValue: z.string().min(1),
  confidence: z.number().min(0).max(1),
  rationale: z.string().min(1),
  sourceAssetId: z.string().optional(),
});
export type InferredFactItem = z.infer<typeof InferredFactItemSchema>;

export const MissingFactItemSchema = z.object({
  field: z.string().min(1),
  importance: z.enum(['essential', 'optional']),
  placeholderToken: z.string().min(1),
  shortQuestionPtMz: z.string().optional(),
});
export type MissingFactItem = z.infer<typeof MissingFactItemSchema>;

export const ClassifiedAssetItemSchema = z.object({
  assetId: z.string().min(1),
  fileName: z.string().min(1),
  category: AssetClassificationCategorySchema,
  classificationConfidence: z.number().min(0).max(1),
  usageMode: AssetUsageModeSchema,
  styleExtractionAllowed: z.boolean(),
  extractedOcrText: z.array(z.string()),
  detectedProductOrService: z.string().optional(),
  detectedBrand: z.string().optional(),
  detectedPrices: z.array(z.string()),
  detectedPromotionalPrices: z.array(z.string()),
  detectedContacts: z.array(z.string()),
  detectedAddresses: z.array(z.string()),
  detectedMarketingCopy: z.array(z.string()),
  detectedPackagingTraits: z.array(z.string()),
  extractedStylePrinciples: z.array(z.string()),
});
export type ClassifiedAssetItem = z.infer<typeof ClassifiedAssetItemSchema>;

export const CompactConfirmationPanelSchema = z.object({
  product: z.string(),
  brand: z.string(),
  price: z.string(),
  contact: z.string(),
  promotionalInfo: z.string(),
});
export type CompactConfirmationPanel = z.infer<typeof CompactConfirmationPanelSchema>;

export const VerifiedAssetProfileSchema = z.object({
  profileId: z.string().min(1),
  generatedAt: z.string().min(1),
  extractionEngine: z.enum(['gemini_vision_ocr', 'deterministic_local']),
  assets: z.array(ClassifiedAssetItemSchema),
  confirmedFacts: z.object({
    product: ConfirmedFactFieldSchema.optional(),
    service: ConfirmedFactFieldSchema.optional(),
    brandName: ConfirmedFactFieldSchema.optional(),
    hasOriginalLogo: z.boolean(),
    logoAssetId: z.string().optional(),
    regularPrice: ConfirmedFactFieldSchema.optional(),
    promotionalPrice: ConfirmedFactFieldSchema.optional(),
    allPriceItems: z.array(ConfirmedFactFieldSchema),
    contacts: z.array(ConfirmedFactFieldSchema),
    addresses: z.array(ConfirmedFactFieldSchema),
    marketingCopy: z.array(ConfirmedFactFieldSchema),
    productCharacteristics: z.array(z.string()),
    visiblePackaging: z.array(z.string()),
    existingPromptText: z.string().optional(),
  }),
  inferredInformation: z.array(InferredFactItemSchema),
  missingInformation: z.array(MissingFactItemSchema),
  compactConfirmation: CompactConfirmationPanelSchema,
  essentialQuestionPtMz: z.string().nullable(),
  providerStatus: z.enum(['gemini_multimodal', 'deterministic_local_no_vision']).optional(),
  uninspectedAssetNames: z.array(z.string()).optional(),
});
export type VerifiedAssetProfile = z.infer<typeof VerifiedAssetProfileSchema>;

export const TextSafeLayoutBlueprintSchema = z.object({
  requiresLayoutBlueprint: z.boolean().optional(),
  textProductionMode: z.enum(['hybrid_artwork_typesetting', 'model_native_text']),
  modeRationalePtMz: z.string().min(1),
  aspectRatio: z.enum(['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9']),
  safeMargins: z.string().min(1),
  editableLogoPreservationRule: z.string().min(1),
  zones: z.object({
    topHeaderZone: z.string().min(1),
    headlineZone: z.string().min(1),
    heroProductZone: z.string().min(1),
    priceAndOfferZone: z.string().min(1),
    ctaAndContactZone: z.string().min(1),
    footerAndTermsZone: z.string().min(1),
  }),
  exactCopy: z.object({
    headline: z.string(),
    supportingLine: z.string(),
    priceDisplay: z.string(),
    promotionalBadge: z.string(),
    ctaText: z.string(),
    contactLine: z.string(),
    addressOrTerms: z.string(),
  }),
});
export type TextSafeLayoutBlueprint = z.infer<typeof TextSafeLayoutBlueprintSchema>;

export const PulmaCreativeDirectionDocSchema = z.object({
  archetypeId: z.string().min(1),
  archetypeName: z.string().min(1),
  skillSource: z.enum(['pulma-commercial-ad-design', 'pulma-video-director']),
  internalReferencesConsulted: z.array(z.string()).min(1),
  styleSource: z.enum(['pulma_internal_knowledge', 'explicit_user_style_reference']),
  creativeConceptPtMz: z.string().min(1),
  commercialHierarchy: z.string().min(1),
  compositionArchitecture: z.string().min(1),
  canvasColourSystem: z.object({
    primaryBgHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    secondarySurfaceHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    textContrastRule: z.string().min(1),
    rationalePtMz: z.string().min(1),
  }),
  typographySystem: z.object({
    displayStyle: z.string().min(1),
    supportingStyle: z.string().min(1),
    hierarchyRule: z.string().min(1),
  }),
  lightingAndPhotography: z.string().min(1),
  productAndLogoPreservationRules: z.array(z.string()).min(1),
});
export type PulmaCreativeDirectionDoc = z.infer<typeof PulmaCreativeDirectionDocSchema>;

export const PipelineStepRecordSchema = z.object({
  stepNumber: z.number().int().min(1).max(9),
  stepTitle: z.string().min(1),
  summary: z.string().min(1),
  status: z.literal('completed'),
});
export type PipelineStepRecord = z.infer<typeof PipelineStepRecordSchema>;

export const PipelineQualityCheckItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  passed: z.boolean(),
  details: z.string().min(1),
});
export type PipelineQualityCheckItem = z.infer<typeof PipelineQualityCheckItemSchema>;

export const PipelineQualityReportSchema = z.object({
  passed: z.boolean(),
  score: z.number().min(0).max(100),
  factualAccuracyPassed: z.boolean(),
  zeroUnauthorizedStyleLeakage: z.boolean(),
  productAndBrandPreserved: z.boolean(),
  modelAdapterCompliant: z.boolean(),
  checks: z.array(PipelineQualityCheckItemSchema).min(1),
  modelLimitationsDisclaimerPtMz: z.string().min(1),
});
export type PipelineQualityReport = z.infer<typeof PipelineQualityReportSchema>;

export const UpgradedPromptInfoSchema = z.object({
  detectedOriginalTask: z.string().min(1),
  diagnosedWeaknesses: z.array(z.string()),
  improvementsApplied: z.array(z.string()),
});
export type UpgradedPromptInfo = z.infer<typeof UpgradedPromptInfoSchema>;

export const PulmaPipelineDeliverableSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  pipelineTrace: z.array(PipelineStepRecordSchema).length(9),
  assetProfile: VerifiedAssetProfileSchema,
  creativeDirection: PulmaCreativeDirectionDocSchema,
  layoutBlueprint: TextSafeLayoutBlueprintSchema,
  compiledPrompt: z.object({
    targetAdapterId: z.string().min(1),
    targetAdapterName: z.string().min(1),
    frameworkStatus: z.enum([
      'pulma_verified_baseline',
      'pulma_configurable_baseline',
      'owner_custom_template',
    ]),
    promptText: z.string().min(1),
    negativePromptText: z.string(),
    assetRoleBindings: z.array(z.string()),
    executionNotesPtMz: z.array(z.string()),
  }),
  upgradedFromExistingPrompt: UpgradedPromptInfoSchema.nullable(),
  qualityReport: PipelineQualityReportSchema,
});
export type PulmaPipelineDeliverable = z.infer<typeof PulmaPipelineDeliverableSchema>;
