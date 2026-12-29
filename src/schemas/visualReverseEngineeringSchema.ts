import { z } from 'zod';

/**
 * Visual Reverse Engineering Zod schemas (DOM-free for Node + Browser compatibility).
 * Aligned with `.agents/skills/engenharia-reversa-visual/schemas/`:
 *  - analysis-output.schema.json
 *  - prompt-output.schema.json
 *  - evaluation/SCORING_RUBRIC.md
 */

export const VreModeSchema = z.enum(['ANALYZE', 'RECREATE', 'ADAPT', 'PROMPT_ONLY']);
export type VreMode = z.infer<typeof VreModeSchema>;

export const VRE_MODE_LABELS_PT: Record<VreMode, string> = {
  ANALYZE: 'Analisar (14 fases)',
  RECREATE: 'Recriar fielmente',
  ADAPT: 'Adaptar estilo',
  PROMPT_ONLY: 'Apenas prompt',
};

export function normalizeVreMode(raw?: string | null): VreMode | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '_');
  if (cleaned === 'ANALYZE' || cleaned === 'RECREATE' || cleaned === 'ADAPT' || cleaned === 'PROMPT_ONLY') {
    return cleaned;
  }
  return undefined;
}

export const VreOutputStrategySchema = z.enum([
  'autonomous_without_reference',
  'reference_conditioned',
]);
export type VreOutputStrategy = z.infer<typeof VreOutputStrategySchema>;

export const VreGenerationSubModeSchema = z.enum([
  'autonomous_text_to_image',
  'nano_banana_multimodal_generation',
  'attached_reference_image_editing',
]);
export type VreGenerationSubMode = z.infer<typeof VreGenerationSubModeSchema>;

export const VrePriorityLevelSchema = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'DECORATIVE']);
export type VrePriorityLevel = z.infer<typeof VrePriorityLevelSchema>;

export const VreInventoryItemSchema = z.object({
  element: z.string().min(1),
  role: z.string().min(1),
  observations: z.array(z.string()).optional(),
  confidence: z.enum(['high', 'medium', 'low']).optional(),
});
export type VreInventoryItem = z.infer<typeof VreInventoryItemSchema>;

export const VreCompositionEntrySchema = z.object({
  element: z.string().min(1),
  position: z.string().min(1),
  x_pct: z.string().optional(),
  y_pct: z.string().optional(),
  width_pct: z.string().optional(),
  height_pct: z.string().optional(),
  rotation: z.string().optional(),
  relative_scale: z.string().nullable(),
  depth_plane: z.string().nullable(),
  overlap: z.string().nullable(),
  priority: VrePriorityLevelSchema,
});
export type VreCompositionEntry = z.infer<typeof VreCompositionEntrySchema>;

export const VreHumanSubjectSpecSchema = z.object({
  present: z.boolean(),
  skin_tone_and_undertone: z.string().optional(),
  skin_texture_and_consistency: z.string().optional(),
  hair_color_cut_texture: z.string().optional(),
  facial_expression_and_gaze: z.string().optional(),
  body_pose_and_hand_contact: z.string().optional(),
  wardrobe_and_accessories: z.string().optional(),
});
export type VreHumanSubjectSpec = z.infer<typeof VreHumanSubjectSpecSchema>;

export const VreProductObjectSpecSchema = z.object({
  name: z.string().min(1),
  category_and_silhouette: z.string().min(1),
  geometry_and_proportions: z.string().min(1),
  materials_and_finish: z.string().min(1),
  components_and_hardware: z.string().min(1),
  labels_and_packaging: z.string().min(1),
  orientation_and_contact: z.string().min(1),
});
export type VreProductObjectSpec = z.infer<typeof VreProductObjectSpecSchema>;

export const VreTextSpecSchema = z.object({
  block_role: z.string().optional(),
  text: z.string().min(1),
  line_breaks: z.array(z.string()),
  placement: z.string().min(1),
  alignment: z.string().optional(),
  typography: z.string().min(1),
  color: z.string().min(1),
  legibility: z.enum(['readable', 'partially_readable', 'illegible']),
});
export type VreTextSpec = z.infer<typeof VreTextSpecSchema>;

export const VreAdaptPlanSchema = z.object({
  preserve: z.array(z.string()),
  replace: z.array(z.string()),
  add: z.array(z.string()),
  remove: z.array(z.string()),
});
export type VreAdaptPlan = z.infer<typeof VreAdaptPlanSchema>;

export const VreAnalysisOutputSchema = z.object({
  mode: VreModeSchema,
  image_profile: z.object({
    category: z.string().min(1),
    visual_medium: z.string().min(1),
    aspect_ratio_estimate: z.string().min(1),
    dimensions: z.string().nullable(),
    objective: z.string().min(1),
    dominant_focal_point: z.string().optional(),
    eye_path: z.string().optional(),
  }),
  visual_inventory: z.array(VreInventoryItemSchema).min(1),
  composition_map: z.array(VreCompositionEntrySchema).min(1),
  subject_specs: z.object({
    human_or_persona: VreHumanSubjectSpecSchema.nullable(),
    animal_or_metaphor: z.string().nullable(),
    products_and_objects: z.array(VreProductObjectSpecSchema),
  }),
  physical_interactions: z.array(z.string()),
  text_specs: z.array(VreTextSpecSchema),
  art_direction: z.object({
    palette: z.array(z.string()).min(1),
    color_functions: z.string().optional(),
    materials: z.array(z.string()).min(1),
    lighting: z.string().min(1),
    camera_and_perspective: z.string().optional(),
    perspective: z.string().min(1),
    style: z.string().min(1),
  }),
  psychology: z.string().min(4),
  priority_matrix: z
    .array(
      z.object({
        element: z.string().min(1),
        priority: VrePriorityLevelSchema,
      }),
    )
    .min(1),
  adapt_plan: VreAdaptPlanSchema.nullable(),
});
export type VreAnalysisOutput = z.infer<typeof VreAnalysisOutputSchema>;

export const VreFidelityLockSchema = z.object({
  lock: z.string().min(1),
  instruction: z.string().min(4),
});
export type VreFidelityLock = z.infer<typeof VreFidelityLockSchema>;

export const VrePromptOutputSchema = z.object({
  mode: z.enum(['RECREATE', 'ADAPT', 'PROMPT_ONLY']),
  autonomous_prompt: z.string().min(300),
  fidelity_locks: z.array(VreFidelityLockSchema),
  negative_constraints: z.array(z.string().min(2)),
  limitations: z.array(z.string().min(4)),
  qa_score: z.number().int().min(0).max(60).nullable(),
});
export type VrePromptOutput = z.infer<typeof VrePromptOutputSchema>;

export const VreRubricDimensionIdSchema = z.enum([
  'autonomy',
  'content',
  'identity',
  'composition',
  'typography',
  'color',
  'materials',
  'physics',
  'photography',
  'art_direction',
  'psychology',
  'consistency',
]);
export type VreRubricDimensionId = z.infer<typeof VreRubricDimensionIdSchema>;

export const VreQualityEvaluationSchema = z.object({
  totalScore: z.number().int().min(0).max(60),
  readinessBand: z.enum(['ready_52_60', 'revise_42_51', 'incomplete_30_41', 'redo_0_29']),
  passed: z.boolean(),
  dependencyCheckPassed: z.boolean(),
  detectedForbiddenDependencies: z.array(z.string()),
  contradictionCheckPassed: z.boolean(),
  detectedContradictions: z.array(z.string()),
  criticalElementsCoveragePassed: z.boolean(),
  missingCriticalElements: z.array(z.string()),
  physicalConsistencyPassed: z.boolean(),
  dimensions: z
    .array(
      z.object({
        id: VreRubricDimensionIdSchema,
        labelPtMz: z.string().min(1),
        score: z.number().int().min(0).max(5),
        notes: z.string().min(1),
      }),
    )
    .length(12),
});
export type VreQualityEvaluation = z.infer<typeof VreQualityEvaluationSchema>;

export const VreAdapterFamilySchema = z.enum([
  'nano_banana_multimodal',
  'attached_image_edit',
  'midjourney_params',
  'sdxl_flux_split',
  'universal_natural',
]);
export type VreAdapterFamily = z.infer<typeof VreAdapterFamilySchema>;

export const VreDeliverableSchema = z.object({
  schemaVersion: z.literal('2.0.0'),
  specialistId: z.literal('visual-reverse-engineering'),
  mode: VreModeSchema,
  outputStrategy: VreOutputStrategySchema,
  generationSubMode: VreGenerationSubModeSchema,
  executionEngine: z.enum(['gemini_multimodal_skill_runtime', 'deterministic_skill_runtime']),
  skillRuntimeTrace: z.object({
    skillRootLoaded: z.boolean(),
    skillVersion: z.string().min(1),
    filesInjected: z.array(z.string()).min(1),
    selectedExamples: z.array(z.string()),
    totalPromptCharsLoaded: z.number().int().nonnegative(),
  }),
  analysis: VreAnalysisOutputSchema,
  promptOutput: VrePromptOutputSchema.nullable(),
  referenceConditionedVariant: z
    .object({
      subMode: VreGenerationSubModeSchema,
      targetAdapterId: z.string().min(1),
      promptText: z.string().min(1),
      attachedAssetBindings: z.array(z.string()),
    })
    .nullable(),
  generatorAdaptation: z
    .object({
      targetAdapterId: z.string().min(1),
      targetAdapterName: z.string().min(1),
      adapterFamily: VreAdapterFamilySchema,
      deliveredPrompt: z.string().min(1),
      negativeChannel: z.string(),
      exactTextLockMarkdown: z.string(),
    })
    .nullable(),
  evaluation: VreQualityEvaluationSchema,
});
export type VreDeliverable = z.infer<typeof VreDeliverableSchema>;
