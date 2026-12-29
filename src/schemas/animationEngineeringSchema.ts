import { z } from 'zod';

/**
 * Schemas for ANIMATE.md v2.0 (Animation Engineering & Video Prompt Reverse Engineering).
 * IMPORTANT: No DOM globals here so `tsconfig.node.json` compiles cleanly.
 */

export const AnimationWorkModeSchema = z.enum([
  'ANALYZE_VIDEO',
  'REVERSE_ENGINEER_PROMPT',
  'IMAGE_TO_VIDEO',
  'TEXT_TO_VIDEO',
  'VIDEO_RECREATE',
  'ADAPT_VIDEO',
  'PROMPT_ONLY',
]);

export type AnimationWorkMode = z.infer<typeof AnimationWorkModeSchema>;

export const ANIMATION_MODE_LABELS_PT: Record<AnimationWorkMode, string> = {
  ANALYZE_VIDEO: 'Análise de Vídeo',
  REVERSE_ENGINEER_PROMPT: 'Auditoria de Prompt de Vídeo',
  IMAGE_TO_VIDEO: 'Animar Imagem (Image-to-Video)',
  TEXT_TO_VIDEO: 'Criar Vídeo por Texto',
  VIDEO_RECREATE: 'Reconstrução de Vídeo',
  ADAPT_VIDEO: 'Adaptação de Vídeo',
  PROMPT_ONLY: 'Prompt de Vídeo Directo',
};

export const AnimationMediumSchema = z.enum([
  'live_action',
  'cgi_3d',
  'stop_motion',
  'motion_graphics',
  'illustration_2d',
  'mixed_media',
]);

export type AnimationMedium = z.infer<typeof AnimationMediumSchema>;

export const AnimationBeatSchema = z.object({
  beatNumber: z.number().int().min(1),
  timecode: z.string().min(5),
  startSec: z.number().min(0),
  endSec: z.number().positive(),
  shotAndState: z.string().min(3),
  subjectProductAction: z.string().min(5),
  camera: z.string().min(3),
  transitionAndText: z.string().min(2),
  audioCue: z.string().min(2),
  exitState: z.string().min(3),
});

export type AnimationBeat = z.infer<typeof AnimationBeatSchema>;

export const AnimationLockIdSchema = z.enum([
  'IDENTITY_LOCK',
  'SKIN_TONE_LOCK',
  'WARDROBE_LOCK',
  'PRODUCT_LOCK',
  'BRAND_LOCK',
  'MATERIAL_LOCK',
  'HAND_LOCK',
  'ANCHOR_LOCK',
  'CAMERA_AXIS_LOCK',
  'LIGHTING_LOCK',
  'BACKGROUND_LOCK',
  'TYPOGRAPHY_LOCK',
  'STATE_LOCK',
  'FINAL_COMPOSITION_LOCK',
]);

export const AnimationContinuityLockSchema = z.object({
  lock: AnimationLockIdSchema,
  instruction: z.string().min(5),
});

export type AnimationContinuityLock = z.infer<typeof AnimationContinuityLockSchema>;

export const AnimationPromptAuditSchema = z.object({
  originalIntent: z.string(),
  strengths: z.array(z.string()),
  issuesDetected: z.array(
    z.object({
      issueType: z.string(),
      description: z.string(),
      resolutionApplied: z.string(),
    }),
  ),
});

export type AnimationPromptAudit = z.infer<typeof AnimationPromptAuditSchema>;

export const AnimationTransformationMechanicsSchema = z.object({
  trigger: z.string(),
  initiation: z.string(),
  propagation: z.string(),
  materialResponse: z.string(),
  structuralChange: z.string(),
  colorGraphicChange: z.string(),
  resolution: z.string(),
  hold: z.string(),
});

export const AnimationDeliverableSchema = z.object({
  mode: AnimationWorkModeSchema,
  medium: AnimationMediumSchema,
  durationSec: z.number().positive(),
  aspectRatio: z.string(),
  targetAdapterId: z.string(),
  targetAdapterName: z.string(),
  supportsNativeAudio: z.boolean(),
  visualBibleSummary: z.object({
    palette: z.string(),
    environmentAndMaterials: z.string(),
    cameraAndPerspective: z.string(),
    lightingDirection: z.string(),
    castingNotePtMz: z.string().optional(),
  }),
  invariants: z.array(z.string()).min(1),
  variables: z.array(z.string()).min(1),
  transformationMechanics: AnimationTransformationMechanicsSchema.optional(),
  continuityLocks: z.array(AnimationContinuityLockSchema).min(3),
  timecodedBeats: z.array(AnimationBeatSchema).min(1),
  audioSyncDirection: z.object({
    musicStyle: z.string(),
    bpmEstimate: z.number().int().min(40).max(200).optional(),
    syncCues: z.array(z.string()),
    limitationNotePtMz: z.string(),
  }),
  promptAudit: AnimationPromptAuditSchema.optional(),
  compiledPrompt: z.string().min(120),
  negativeConstraints: z.string(),
  skillFilesLoaded: z.array(z.string()),
  executionMode: z.enum(['deterministic_specialist_compiler', 'gemini_live_multimodal']),
  honestNoticePtMz: z.string(),
});

export type AnimationDeliverable = z.infer<typeof AnimationDeliverableSchema>;
