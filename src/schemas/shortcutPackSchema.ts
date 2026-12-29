import { z } from 'zod';

/**
 * PULMA AI — Advanced Creative Direction Shortcut Packs & 8-Step Engine Schemas
 * Strictly DOM-free for Node (`tsconfig.node.json`) + Browser compatibility.
 */

export const CreativeIntensitySchema = z.enum(['subtle', 'bold', 'surreal', 'cinematic']);
export type CreativeIntensity = z.infer<typeof CreativeIntensitySchema>;

export const CREATIVE_INTENSITY_LABELS_PT: Record<CreativeIntensity, string> = {
  subtle: 'Subtil',
  bold: 'Forte',
  surreal: 'Surreal',
  cinematic: 'Cinemático',
};

export const CREATIVE_INTENSITY_DESCRIPTIONS_PT: Record<CreativeIntensity, string> = {
  subtle: 'Transformação elegante e contida.',
  bold: 'Direcção criativa forte e marcante.',
  surreal: 'Relações visuais inesperadas e imaginativas.',
  cinematic: 'Luz, atmosfera e narrativa de filme.',
};

export const ShortcutPackCategoryIdSchema = z.enum([
  'essential-studio',
  'ai-art-director',
  'surreal-worlds',
  'unreal-cgi',
  'cinematic-universe',
  'advertising-vfx',
  'experimental-editorial',
]);
export type ShortcutPackCategoryId = z.infer<typeof ShortcutPackCategoryIdSchema>;

export const ConflictRuleSchema = z.object({
  conflictingCommand: z.string().regex(/^\/[a-z0-9]+$/),
  strategy: z.enum([
    'override_lighting',
    'merge_spatial',
    'subordinate_effect',
    'warn_and_harmonize',
  ]),
  resolutionNote: z.string().min(4),
});
export type ConflictRule = z.infer<typeof ConflictRuleSchema>;

export const ShortcutDefinitionSchema = z.object({
  id: z.string().min(2),
  command: z.string().regex(/^\/[a-z0-9]+$/),
  aliases: z.array(z.string().regex(/^\/[a-z0-9]+$/)),
  packId: ShortcutPackCategoryIdSchema,
  tier: z.enum(['essential', 'advanced_creative_direction']),
  displayNamePtMz: z.string().min(2),
  shortDescriptionPtMz: z.string().min(8),
  whatItDoesPtMz: z.string().min(12),
  whenToUsePtMz: z.string().min(10),
  practicalExamplePtMz: z.string().min(10),
  previewThumbnail: z.string().min(1),
  promptExample: z.string().min(80),

  // All 16 required creative engineering fields (Section 13)
  creativeDirection: z.string().min(12),
  conceptLogic: z.string().min(12),
  visualMetaphor: z.string().min(8),
  compositionStrategy: z.string().min(12),
  spatialRelationships: z.string().min(12),
  cameraDirection: z.string().min(12),
  lightingDirection: z.string().min(12),
  materialStrategy: z.string().min(12),
  environmentStrategy: z.string().min(12),
  visualHierarchy: z.string().min(12),
  preservationLocks: z.array(z.string().min(4)).min(1),
  negativeConstraints: z.array(z.string().min(3)).min(2),
  compatibleCommands: z.array(z.string().regex(/^\/[a-z0-9]+$/)),
  conflictRules: z.array(ConflictRuleSchema),
  creativeIntensity: z.object({
    default: CreativeIntensitySchema,
    modifiers: z.object({
      subtle: z.string().min(6),
      bold: z.string().min(6),
      surreal: z.string().min(6),
      cinematic: z.string().min(6),
    }),
  }),
  modelAdaptations: z.record(z.string(), z.string().min(6)),
});
export type ShortcutDefinition = z.infer<typeof ShortcutDefinitionSchema>;

export const ShortcutPackCategorySchema = z.object({
  id: ShortcutPackCategoryIdSchema,
  tier: z.enum(['essential', 'advanced_creative_direction']),
  titlePtMz: z.string().min(2),
  shortLabelEn: z.string().min(2),
  descriptionPtMz: z.string().min(10),
  thumbnail: z.string().min(1),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});
export type ShortcutPackCategory = z.infer<typeof ShortcutPackCategorySchema>;

export const ShortcutCombinationPresetSchema = z.object({
  id: z.string().min(2),
  namePtMz: z.string().min(2),
  categoryLabelPtMz: z.string().min(2),
  commands: z.array(z.string().regex(/^\/[a-z0-9]+$/)).min(2),
  defaultIntensity: CreativeIntensitySchema,
  conceptSummaryPtMz: z.string().min(12),
  exampleUserPromptPtMz: z.string().min(10),
  thumbnail: z.string().min(1),
});
export type ShortcutCombinationPreset = z.infer<typeof ShortcutCombinationPresetSchema>;

export const SubjectDomainIdSchema = z.enum([
  'perfume_fragrance',
  'handbag_fashion_accessory',
  'automobile_supercar',
  'smartphone_technology',
  'food_culinary',
  'skincare_cosmetics',
  'human_fashion_portrait',
  'architecture_building',
  'natural_landscape',
  'beverage_bottle_can',
  'general_commercial_subject',
]);
export type SubjectDomainId = z.infer<typeof SubjectDomainIdSchema>;

export const ForgedConceptItemSchema = z.object({
  conceptId: z.string().min(1),
  conceptName: z.string().min(2),
  coreVisualIdea: z.string().min(12),
  creativeMetaphor: z.string().min(10),
  compositionDirection: z.string().min(12),
  environment: z.string().min(12),
  colorPalette: z.array(z.string()).min(3),
  lightingApproach: z.string().min(12),
  visualStorytelling: z.string().min(12),
  completeGenerationPrompt: z.string().min(280),
});
export type ForgedConceptItem = z.infer<typeof ForgedConceptItemSchema>;

export const ShortcutEightStepCodeSchema = z.enum([
  'UNDERSTAND',
  'CONCEPTUALIZE',
  'ART_DIRECT',
  'PHOTOGRAPHICALLY_DESIGN',
  'BUILD_THE_SCENE',
  'PROTECT_THE_SUBJECT',
  'COMPILE',
  'VALIDATE',
]);

export const ShortcutEngineDeliverableSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  activeCommands: z.array(z.string().regex(/^\/[a-z0-9]+$/)).min(1),
  resolvedAliases: z.array(z.object({ input: z.string(), resolvedTo: z.string() })),
  creativeIntensity: CreativeIntensitySchema,
  subjectDomain: SubjectDomainIdSchema,
  executionEngine: z.enum(['gemini_live_creative_director', 'deterministic_creative_director']),
  eightStepTrace: z
    .array(
      z.object({
        stepNumber: z.number().int().min(1).max(8),
        stepCode: ShortcutEightStepCodeSchema,
        summaryPtMz: z.string().min(4),
      }),
    )
    .length(8),
  centralIdeaPtMz: z.string().min(8),
  visualMetaphorApplied: z.string().min(6),
  mergedArtDirection: z.object({
    composition: z.string().min(8),
    spatialLayers: z.string().min(8),
    cameraAndPerspective: z.string().min(8),
    lightingAndAtmosphere: z.string().min(8),
    colorSystem: z.string().min(8),
    materialBehavior: z.string().min(8),
    subjectProtectionRules: z.array(z.string().min(4)).min(1),
    negativeConstraints: z.array(z.string().min(3)).min(1),
    conflictsResolved: z.array(z.string()),
  }),
  forgedConcepts: z.array(ForgedConceptItemSchema).length(3).nullable(),
  selectedConceptIndex: z.number().int().min(0).max(2),
  compiledPrompt: z.object({
    targetAdapterId: z.string().min(1),
    targetAdapterName: z.string().min(1),
    promptText: z.string().min(200),
    negativePromptText: z.string(),
    emulationDisclaimerPtMz: z.string().nullable(),
  }),
  validation: z.object({
    passed: z.boolean(),
    score: z.number().int().min(0).max(100),
    checks: z
      .array(
        z.object({
          id: z.string().min(1),
          labelPtMz: z.string().min(1),
          passed: z.boolean(),
          details: z.string().min(1),
        }),
      )
      .min(1),
  }),
});
export type ShortcutEngineDeliverable = z.infer<typeof ShortcutEngineDeliverableSchema>;
