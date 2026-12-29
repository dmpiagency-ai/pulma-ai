import { z } from 'zod';

/**
 * Zero DOM globals are used here so both `tsconfig.app.json` (browser)
 * and `tsconfig.node.json` (Node server / benchmark CLI) validate identically.
 */

export const ReferenceRoleIdSchema = z.enum([
  'subject_identity',
  'product_reference',
  'visual_style',
  'composition',
  'camera_direction',
  'environment',
  'lighting',
  'materials',
  'animation_reference',
  'typography_reference',
]);

export type ReferenceRoleId = z.infer<typeof ReferenceRoleIdSchema>;

export const REFERENCE_ROLE_LABELS_PT: Record<ReferenceRoleId, string> = {
  subject_identity: 'Identidade do sujeito',
  product_reference: 'Referência de produto',
  visual_style: 'Estilo visual',
  composition: 'Composição',
  camera_direction: 'Direcção de câmara',
  environment: 'Ambiente / Cenário',
  lighting: 'Iluminação',
  materials: 'Materiais e texturas',
  animation_reference: 'Referência de animação',
  typography_reference: 'Referência tipográfica',
};

export const REFERENCE_ROLE_OPTIONS: Array<{ id: ReferenceRoleId; label: string }> = (
  Object.keys(REFERENCE_ROLE_LABELS_PT) as ReferenceRoleId[]
).map((id) => ({ id, label: REFERENCE_ROLE_LABELS_PT[id] }));

export function normalizeReferenceRole(raw?: string): ReferenceRoleId {
  const val = (raw || '').trim().toLowerCase();
  if ((Object.keys(REFERENCE_ROLE_LABELS_PT) as string[]).includes(val)) {
    return val as ReferenceRoleId;
  }
  if (/sujeito|rosto|face|personagem|identidade|subject/.test(val)) return 'subject_identity';
  if (/produto|embalagem|garrafa|product|frasco/.test(val)) return 'product_reference';
  if (/estilo|style|est[eé]tica/.test(val)) return 'visual_style';
  if (/composi|enquadra|layout|grid/.test(val)) return 'composition';
  if (/c[âa]mara|lente|lens|camera/.test(val)) return 'camera_direction';
  if (/ambiente|cen[áa]rio|fundo|environment|set/.test(val)) return 'environment';
  if (/ilumina|luz|lighting/.test(val)) return 'lighting';
  if (/material|textura|argila|papel|surface/.test(val)) return 'materials';
  if (/anima|movimento|stop|motion/.test(val)) return 'animation_reference';
  if (/tipograf|tipo|texto|font/.test(val)) return 'typography_reference';
  if (/paleta|cor/.test(val)) return 'visual_style';
  if (/storyboard/.test(val)) return 'composition';
  return 'visual_style';
}

export const ColorSwatchSchema = z.object({
  hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  nome: z.string().min(2),
});

export const PerReferenceAnalysisSchema = z.object({
  referenceId: z.string().min(1),
  fileName: z.string().min(1),
  role: ReferenceRoleIdSchema,
  roleLabel: z.string().min(1),
  extractedPrinciples: z.array(z.string().min(4)).min(1),
  projectApplication: z.string().min(8),
  nonLiteralGuideline: z.string().min(8),
  dominantHexColors: z.array(z.string()),
  technicalObservations: z.string().min(6),
});

export const StructuredVisualDNASchema = z.object({
  subjectIdentity: z.string().min(8),
  visualStyle: z.string().min(8),
  composition: z.string().min(8),
  cameraDirection: z.string().min(8),
  lighting: z.string().min(8),
  colourPalette: z.object({
    dominant: z.array(ColorSwatchSchema).min(1),
    secondary: z.array(ColorSwatchSchema).min(1),
    contrastRatio: z.string().min(4),
    chromaticRelationships: z.string().min(6),
    backgroundTreatment: z.string().min(6),
  }),
  materials: z.string().min(8),
  environment: z.string().min(8),
  animationLanguage: z.string().min(8),
  typographyDirection: z.string().min(6),
  continuityRules: z.array(z.string().min(6)).min(2),
  preservationConstraints: z.array(z.string().min(6)).min(1),
  perReferenceAnalyses: z.array(PerReferenceAnalysisSchema),
  approved: z.boolean(),
  analysisSource: z.enum(['gemini_multimodal', 'deterministic_dev_engine']),
});

export type StructuredVisualDNA = z.infer<typeof StructuredVisualDNASchema>;
export type PerReferenceAnalysis = z.infer<typeof PerReferenceAnalysisSchema>;

export const StructuredCreativeBriefSchema = z.object({
  projectObjective: z.string().min(8),
  targetAudience: z.string().min(8),
  productOrSubject: z.string().min(4),
  commercialMessage: z.string().min(8),
  creativeConcept: z.string().min(12),
  artDirection: z.string().min(12),
  visualLanguage: z.string().min(12),
  narrativeStructure: z.string().min(12),
  cameraApproach: z.string().min(12),
  lightingApproach: z.string().min(12),
  animationApproach: z.string().min(12),
  productionStyle: z.string().min(8),
  finalOutputFormat: z.string().min(4),
});

export type StructuredCreativeBrief = z.infer<typeof StructuredCreativeBriefSchema>;

export const StopMotionSpecificationSchema = z.object({
  materials: z.string().min(12),
  physicalEnvironment: z.string().min(12),
  objectMovement: z.string().min(12),
  frameToFrameBehavior: z.string().min(12),
  cameraStability: z.string().min(12),
  lightingConsistency: z.string().min(12),
  intendedAnimationRhythm: z.string().min(12),
  transitionLogic: z.string().min(12),
});

export type StopMotionSpecification = z.infer<typeof StopMotionSpecificationSchema>;

export const GlobalContinuityDocSchema = z.object({
  projectId: z.string().min(1),
  subjectLock: z.string().min(10),
  wardrobeOrPackagingLock: z.string().min(8),
  colourTemperatureKelvin: z.string().min(4),
  keyLightDirection: z.string().min(8),
  environmentAndHorizonLock: z.string().min(8),
  lensSetSignature: z.string().min(6),
  materialAndTextureLock: z.string().min(8),
  transitionGrammar: z.string().min(8),
});

export type GlobalContinuityDoc = z.infer<typeof GlobalContinuityDocSchema>;

export const DirectorSceneSchema = z.object({
  sceneId: z.string().min(1),
  sceneNumber: z.number().int().positive(),
  sceneTitle: z.string().min(2),
  narrativePurpose: z.string().min(8),
  durationSec: z.number().min(2).max(15),
  environment: z.string().min(8),
  subject: z.string().min(4),
  action: z.string().min(10),
  composition: z.string().min(8),
  shotSize: z.string().min(4),
  cameraAngle: z.string().min(4),
  cameraMovement: z.string().min(4),
  lensCharacteristics: z.string().min(6),
  lighting: z.string().min(8),
  materialDetails: z.string().min(8),
  animationMethod: z.string().min(8),
  transition: z.string().min(6),
  continuityRequirements: z.string().min(8),
  soundDirection: z.string().min(8),
  thumbnailUrl: z.string().optional(),
});

export type DirectorScene = z.infer<typeof DirectorSceneSchema>;

export const EngineeredImagePromptSchema = z.object({
  promptId: z.string().min(1),
  sceneId: z.string().min(1),
  sceneNumber: z.number().int().positive(),
  targetPlatformId: z.string().min(1),
  targetPlatformName: z.string().min(1),
  aspectRatio: z.string().min(3),
  baseSubjectInstructions: z.string().min(10),
  referenceImageRoles: z.string().min(8),
  styleDirection: z.string().min(8),
  composition: z.string().min(8),
  camera: z.string().min(8),
  lighting: z.string().min(8),
  materials: z.string().min(8),
  preservationConstraints: z.string().min(8),
  negativeConstraints: z.string(),
  compiledPrompt: z.string().min(40),
});

export type EngineeredImagePrompt = z.infer<typeof EngineeredImagePromptSchema>;

export const EngineeredVideoPromptSchema = z.object({
  promptId: z.string().min(1),
  sceneId: z.string().min(1),
  sceneNumber: z.number().int().positive(),
  durationSec: z.number().min(2).max(15),
  targetPlatformId: z.string().min(1),
  targetPlatformName: z.string().min(1),
  aspectRatio: z.string().min(3),
  keyframeImageInstruction: z.string().min(20),
  videoAnimationInstruction: z.string().min(20),
  startFrameInstruction: z.string().min(12),
  endFrameInstruction: z.string().min(12),
  cameraAndLensInstruction: z.string().min(10),
  lightingAndMaterialInstruction: z.string().min(10),
  sceneContinuityRequirements: z.string().min(10),
  soundAndFoleyInstruction: z.string().min(6),
  negativeConstraints: z.string(),
  compiledPrompt: z.string().min(60),
});

export type EngineeredVideoPrompt = z.infer<typeof EngineeredVideoPromptSchema>;

export const ModelSpecificInstructionBundleSchema = z.object({
  platformId: z.string().min(1),
  platformName: z.string().min(1),
  category: z.enum(['video', 'image']),
  verifiedCapabilities: z.object({
    supportedRatios: z.array(z.string()),
    maxDurationSec: z.number().optional(),
    supportsNegativePrompt: z.boolean(),
    supportsKeyframeReference: z.boolean(),
    supportsStartEndFrames: z.boolean(),
    supportsAudioCues: z.boolean(),
    verificationNote: z.string(),
  }),
  syntaxRulesApplied: z.array(z.string().min(4)).min(1),
  executionSequence: z.array(z.string().min(6)).min(1),
  imagePrompts: z.array(EngineeredImagePromptSchema),
  videoPrompts: z.array(EngineeredVideoPromptSchema),
});

export type ModelSpecificInstructionBundle = z.infer<typeof ModelSpecificInstructionBundleSchema>;

export const QualityCheckItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(4),
  passed: z.boolean(),
  severity: z.enum(['critical', 'warning']),
  details: z.string().min(4),
});

export const MissingInfoQuestionSchema = z.object({
  id: z.string().min(1),
  field: z.string().min(1),
  question: z.string().min(6),
  suggestedOptions: z.array(z.string()).optional(),
});

export const QualityAssessmentSchema = z.object({
  passed: z.boolean(),
  deterministicScore: z.number().min(0).max(100),
  checks: z.array(QualityCheckItemSchema).min(10),
  bannedPhrasesFound: z.array(z.string()),
  contradictionsFound: z.array(z.string()),
  missingInformationQuestions: z.array(MissingInfoQuestionSchema),
  aiCriticReview: z.object({
    executed: z.boolean(),
    score: z.number().min(0).max(100).optional(),
    critique: z.string().optional(),
    reasonNotExecuted: z.string().optional(),
  }),
  externalGenerationDisclaimer: z.string().min(20),
});

export type QualityAssessment = z.infer<typeof QualityAssessmentSchema>;

export const KnowledgeSourceTraceSchema = z.object({
  domainId: z.string().min(1),
  domainName: z.string().min(1),
  principlesAppliedCount: z.number().int().nonnegative(),
  constraintsAppliedCount: z.number().int().nonnegative(),
});

export const VideoDirectorModeSchema = z.enum([
  'commercial_video',
  'stop_motion',
  'motion_design',
  'product_film',
  'cinematography',
]);

export type VideoDirectorMode = z.infer<typeof VideoDirectorModeSchema>;

export const VideoDirectorDeliverableSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  specialistId: z.literal('pulma-video-director'),
  specialistName: z.literal('PULMA VIDEO DIRECTOR'),
  mode: VideoDirectorModeSchema,
  generatedAt: z.string().min(10),
  executionMode: z.enum(['gemini_live', 'deterministic_dev_engine']),
  projectInfo: z.object({
    projectId: z.string().min(1),
    projectName: z.string().min(1),
    objective: z.string().min(1),
    intention: z.string().min(1),
    format: z.enum(['1:1', '4:5', '9:16', '3:4', '16:9', '4:3', '3:2', '2:3', '21:9']),
    totalDurationSec: z.number().min(2),
    sceneCount: z.number().int().positive(),
    primaryPlatformId: z.string().min(1),
    primaryPlatformName: z.string().min(1),
    knowledgeSourcesUsed: z.array(KnowledgeSourceTraceSchema).min(1),
  }),
  visualDNA: StructuredVisualDNASchema,
  creativeBrief: StructuredCreativeBriefSchema,
  stopMotionSpec: StopMotionSpecificationSchema.nullable(),
  globalContinuity: GlobalContinuityDocSchema,
  sceneList: z.array(DirectorSceneSchema).min(1),
  imagePrompts: z.array(EngineeredImagePromptSchema).min(1),
  videoPrompts: z.array(EngineeredVideoPromptSchema).min(1),
  modelSpecificInstructions: z.record(z.string(), ModelSpecificInstructionBundleSchema),
  qualityAssessment: QualityAssessmentSchema,
});

export type VideoDirectorDeliverable = z.infer<typeof VideoDirectorDeliverableSchema>;
