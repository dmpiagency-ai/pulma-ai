import {
  VideoDirectorDeliverableSchema,
  type ModelSpecificInstructionBundle,
  type VideoDirectorDeliverable,
} from '../../src/schemas/videoDirectorSchema';
import type { AspectRatioOption, PulmaProject, VisualReferenceItem } from '../../src/types/pulma';
import { retrieveSpecialistKnowledge } from './knowledge/retriever';
import { resolveVideoDirectorMode } from './specialistRegistry';
import { analyzeReferencesForVideoDirector } from './referenceAnalyzer';
import { buildStopMotionSpecification } from './stopMotionSpecialist';
import { buildStructuredCreativeBrief } from './creativeBriefEngine';
import { buildGlobalContinuityDoc, buildStoryboardScenes } from './storyboardEngine';
import { getVerifiedCapabilities } from './adapters/capabilityRegistry';
import { compileGoogleFlowVeoVideoPrompt } from './adapters/googleFlowVeoAdapter';
import { compileNanoBananaImagePrompt } from './adapters/nanoBananaAdapter';
import { compileKlingVideoPrompt } from './adapters/klingAdapter';
import {
  compileConfigurableImagePrompt,
  compileConfigurableVideoPrompt,
} from './adapters/configurablePlatformAdapter';
import { runQualityControlEngine } from './qualityControl';

export interface VideoDirectorInput {
  projectId: string;
  projectName: string;
  frontendSpecialistId: string;
  objective: string;
  intention: string;
  answers?: Record<string, string>;
  references?: VisualReferenceItem[];
  referenceUrl?: string;
  primaryPlatformId?: string;
  format?: AspectRatioOption;
  durationSec?: number;
  sceneCount?: number;
  fallbackThumb?: string;
  useLiveApi?: boolean;
}

export interface VideoDirectorRunResult {
  valid: boolean;
  deliverable?: VideoDirectorDeliverable;
  validationErrors?: string[];
}

export async function runPulmaVideoDirector(input: VideoDirectorInput): Promise<VideoDirectorRunResult> {
  const answers = input.answers ?? {};
  const references = input.references ?? [];
  const format: AspectRatioOption = input.format ?? '9:16';
  const mode = resolveVideoDirectorMode(input.frontendSpecialistId, input.intention);
  const primaryPlatformId = input.primaryPlatformId || 'google-flow-veo';
  const primaryCap = getVerifiedCapabilities(primaryPlatformId, primaryPlatformId, 'video');
  const sceneCount = Math.max(2, Math.min(8, input.sceneCount ?? 4));
  const totalDurationSec = Math.max(4, Math.min(60, input.durationSec ?? sceneCount * 4));

  // STAGE 1: Modular Knowledge Retrieval
  const knowledge = retrieveSpecialistKnowledge({
    mode,
    hasImageReferences: references.length > 0,
    intention: input.intention,
  });

  // STAGE 2: Reference Analysis & 12-Field Visual DNA
  const visualDNA = await analyzeReferencesForVideoDirector({
    mode,
    objective: input.objective,
    intention: input.intention,
    referenceUrl: input.referenceUrl,
    references,
    useLiveApi: input.useLiveApi,
  });

  // STAGE 3: Stop-Motion 8-Point Spec (when applicable) + 13-Section Anti-Vague Creative Brief
  const stopMotionSpec =
    mode === 'stop_motion'
      ? buildStopMotionSpecification({
          intention: input.intention,
          answers,
          visualDNA,
        })
      : null;

  const creativeBrief = buildStructuredCreativeBrief({
    projectName: input.projectName,
    objective: input.objective,
    intention: input.intention,
    answers,
    format,
    durationSec: totalDurationSec,
    sceneCount,
    mode,
    visualDNA,
    stopMotionSpec,
  });

  // STAGE 4: Global Continuity Document + 18-Field Storyboard Scenes
  const globalContinuity = buildGlobalContinuityDoc({
    projectId: input.projectId,
    mode,
    visualDNA,
    brief: creativeBrief,
    stopMotionSpec,
  });

  const sceneList = buildStoryboardScenes({
    projectId: input.projectId,
    projectName: input.projectName,
    mode,
    intention: input.intention,
    format,
    sceneCount,
    totalDurationSec,
    maxClipDurationSec: primaryCap.maxDurationSec ?? 8,
    visualDNA,
    brief: creativeBrief,
    continuity: globalContinuity,
    stopMotionSpec,
    referenceThumbnails: references.map((r) => r.dataUrl).filter(Boolean),
    fallbackThumb:
      input.fallbackThumb ||
      (mode === 'stop_motion' ? '/media/spec-stopmotion.png' : mode === 'motion_design' ? '/media/spec-motion.png' : '/media/spec-video.png'),
  });

  // STAGE 5: Model-Specific Adapters (Google Flow / Veo, Nano Banana, Kling + primary custom if any)
  const nanoBananaCap = getVerifiedCapabilities('nano-banana');
  const nanoBananaImagePrompts = sceneList.map((scene) =>
    compileNanoBananaImagePrompt({
      scene,
      aspectRatio: format,
      visualDNA,
      continuity: globalContinuity,
      stopMotionSpec,
    }),
  );

  const veoCap = getVerifiedCapabilities('google-flow-veo');
  const veoVideoPrompts = sceneList.map((scene) =>
    compileGoogleFlowVeoVideoPrompt({
      scene,
      aspectRatio: format,
      visualDNA,
      continuity: globalContinuity,
      stopMotionSpec,
    }),
  );

  const klingCap = getVerifiedCapabilities('kling-ai');
  const klingVideoPrompts = sceneList.map((scene) =>
    compileKlingVideoPrompt({
      scene,
      aspectRatio: format,
      visualDNA,
      continuity: globalContinuity,
      stopMotionSpec,
    }),
  );

  const modelSpecificInstructions: Record<string, ModelSpecificInstructionBundle> = {
    'google-flow-veo': {
      platformId: veoCap.platformId,
      platformName: veoCap.platformName,
      category: 'video',
      verifiedCapabilities: {
        supportedRatios: veoCap.supportedRatios,
        maxDurationSec: veoCap.maxDurationSec,
        supportsNegativePrompt: veoCap.supportsNegativePrompt,
        supportsKeyframeReference: veoCap.supportsKeyframeReference,
        supportsStartEndFrames: veoCap.supportsStartEndFrames,
        supportsAudioCues: veoCap.supportsAudioCues,
        verificationNote: veoCap.verificationNote,
      },
      syntaxRulesApplied: veoCap.syntaxRules,
      executionSequence: veoCap.executionSequence,
      imagePrompts: nanoBananaImagePrompts,
      videoPrompts: veoVideoPrompts,
    },
    'nano-banana': {
      platformId: nanoBananaCap.platformId,
      platformName: nanoBananaCap.platformName,
      category: 'image',
      verifiedCapabilities: {
        supportedRatios: nanoBananaCap.supportedRatios,
        supportsNegativePrompt: nanoBananaCap.supportsNegativePrompt,
        supportsKeyframeReference: nanoBananaCap.supportsKeyframeReference,
        supportsStartEndFrames: nanoBananaCap.supportsStartEndFrames,
        supportsAudioCues: nanoBananaCap.supportsAudioCues,
        verificationNote: nanoBananaCap.verificationNote,
      },
      syntaxRulesApplied: nanoBananaCap.syntaxRules,
      executionSequence: nanoBananaCap.executionSequence,
      imagePrompts: nanoBananaImagePrompts,
      videoPrompts: [],
    },
    'kling-ai': {
      platformId: klingCap.platformId,
      platformName: klingCap.platformName,
      category: 'video',
      verifiedCapabilities: {
        supportedRatios: klingCap.supportedRatios,
        maxDurationSec: klingCap.maxDurationSec,
        supportsNegativePrompt: klingCap.supportsNegativePrompt,
        supportsKeyframeReference: klingCap.supportsKeyframeReference,
        supportsStartEndFrames: klingCap.supportsStartEndFrames,
        supportsAudioCues: klingCap.supportsAudioCues,
        verificationNote: klingCap.verificationNote,
      },
      syntaxRulesApplied: klingCap.syntaxRules,
      executionSequence: klingCap.executionSequence,
      imagePrompts: nanoBananaImagePrompts,
      videoPrompts: klingVideoPrompts,
    },
  };

  if (!modelSpecificInstructions[primaryPlatformId]) {
    if (primaryCap.category === 'image') {
      const customImgs = sceneList.map((scene) =>
        compileConfigurableImagePrompt({
          platformId: primaryPlatformId,
          platformName: primaryCap.platformName,
          scene,
          aspectRatio: format,
          visualDNA,
          continuity: globalContinuity,
          stopMotionSpec,
        }),
      );
      modelSpecificInstructions[primaryPlatformId] = {
        platformId: primaryPlatformId,
        platformName: primaryCap.platformName,
        category: 'image',
        verifiedCapabilities: {
          supportedRatios: primaryCap.supportedRatios,
          supportsNegativePrompt: primaryCap.supportsNegativePrompt,
          supportsKeyframeReference: primaryCap.supportsKeyframeReference,
          supportsStartEndFrames: primaryCap.supportsStartEndFrames,
          supportsAudioCues: primaryCap.supportsAudioCues,
          verificationNote: primaryCap.verificationNote,
        },
        syntaxRulesApplied: primaryCap.syntaxRules,
        executionSequence: primaryCap.executionSequence,
        imagePrompts: customImgs,
        videoPrompts: [],
      };
    } else {
      const customVids = sceneList.map((scene) =>
        compileConfigurableVideoPrompt({
          platformId: primaryPlatformId,
          platformName: primaryCap.platformName,
          scene,
          aspectRatio: format,
          visualDNA,
          continuity: globalContinuity,
          stopMotionSpec,
        }),
      );
      modelSpecificInstructions[primaryPlatformId] = {
        platformId: primaryPlatformId,
        platformName: primaryCap.platformName,
        category: 'video',
        verifiedCapabilities: {
          supportedRatios: primaryCap.supportedRatios,
          maxDurationSec: primaryCap.maxDurationSec,
          supportsNegativePrompt: primaryCap.supportsNegativePrompt,
          supportsKeyframeReference: primaryCap.supportsKeyframeReference,
          supportsStartEndFrames: primaryCap.supportsStartEndFrames,
          supportsAudioCues: primaryCap.supportsAudioCues,
          verificationNote: primaryCap.verificationNote,
        },
        syntaxRulesApplied: primaryCap.syntaxRules,
        executionSequence: primaryCap.executionSequence,
        imagePrompts: nanoBananaImagePrompts,
        videoPrompts: customVids,
      };
    }
  }

  const primaryVideoPrompts =
    modelSpecificInstructions[primaryPlatformId]?.videoPrompts.length
      ? modelSpecificInstructions[primaryPlatformId].videoPrompts
      : veoVideoPrompts;
  const primaryImagePrompts =
    modelSpecificInstructions[primaryPlatformId]?.imagePrompts.length
      ? modelSpecificInstructions[primaryPlatformId].imagePrompts
      : nanoBananaImagePrompts;

  // STAGE 6: Independent Quality Control Engine
  const qualityAssessment = await runQualityControlEngine({
    objective: input.objective,
    intention: input.intention,
    mode,
    answers,
    visualDNA,
    brief: creativeBrief,
    stopMotionSpec,
    continuity: globalContinuity,
    scenes: sceneList,
    imagePrompts: primaryImagePrompts,
    videoPrompts: primaryVideoPrompts,
    modelBundles: modelSpecificInstructions,
    primaryPlatformMaxSec: primaryCap.maxDurationSec,
    useLiveApi: input.useLiveApi,
  });

  const candidate = {
    schemaVersion: '1.0.0' as const,
    specialistId: 'pulma-video-director' as const,
    specialistName: 'PULMA VIDEO DIRECTOR' as const,
    mode,
    generatedAt: new Date().toISOString(),
    executionMode:
      visualDNA.analysisSource === 'gemini_multimodal'
        ? ('gemini_live' as const)
        : ('deterministic_dev_engine' as const),
    projectInfo: {
      projectId: input.projectId,
      projectName: input.projectName,
      objective: input.objective,
      intention: input.intention,
      format,
      totalDurationSec: sceneList.reduce((acc, s) => acc + s.durationSec, 0),
      sceneCount: sceneList.length,
      primaryPlatformId,
      primaryPlatformName: primaryCap.platformName,
      knowledgeSourcesUsed: knowledge.trace,
    },
    visualDNA,
    creativeBrief,
    stopMotionSpec,
    globalContinuity,
    sceneList,
    imagePrompts: primaryImagePrompts,
    videoPrompts: primaryVideoPrompts,
    modelSpecificInstructions,
    qualityAssessment,
  };

  const validated = VideoDirectorDeliverableSchema.safeParse(candidate);
  if (!validated.success) {
    return {
      valid: false,
      validationErrors: validated.error.issues.map(
        (iss) => `${iss.path.join('.')}: ${iss.message}`,
      ),
    };
  }

  return {
    valid: true,
    deliverable: validated.data,
  };
}

/**
 * Projects the validated `VideoDirectorDeliverable` onto legacy `PulmaProject`
 * fields so every existing UI workspace continues working seamlessly.
 */
export function mapDeliverableToProjectPatch(
  deliverable: VideoDirectorDeliverable,
): Partial<PulmaProject> {
  return {
    directorDeliverable: deliverable,
    visualDNA: {
      composicao: {
        layout: deliverable.visualDNA.composition,
        posicionamentoSujeito: deliverable.visualDNA.subjectIdentity,
        hierarquiaVisual: deliverable.creativeBrief.narrativeStructure,
        espacoNegativo: deliverable.visualDNA.typographyDirection,
        enquadramento: deliverable.visualDNA.cameraDirection,
      },
      cor: {
        coresDominantes: deliverable.visualDNA.colourPalette.dominant,
        coresSecundarias: deliverable.visualDNA.colourPalette.secondary,
        contraste: deliverable.visualDNA.colourPalette.contrastRatio,
        relacoesCromaticas: deliverable.visualDNA.colourPalette.chromaticRelationships,
        tratamentoFundo: deliverable.visualDNA.colourPalette.backgroundTreatment,
      },
      tipografia: {
        caracteristicas: deliverable.visualDNA.typographyDirection,
        hierarquia: 'Título de impacto + apoio conciso (composição vectorial em pós-produção).',
        peso: '700/800 em títulos, 400/500 em legendas.',
        alinhamento: 'Alinhado à zona de espaço negativo definida no fecho.',
        posicionamentoTexto: 'Exclusivamente fora do frame de IA.',
      },
      fotografia: {
        iluminacao: deliverable.visualDNA.lighting,
        lente: deliverable.globalContinuity.lensSetSignature,
        perspectiva: 'Ângulo motivado por escala de plano preservando eixo de 180°.',
        profundidadeCampo: 'Controlada por abertura aparente f/4–f/5.6.',
        anguloCamara: deliverable.visualDNA.cameraDirection,
        textura: deliverable.visualDNA.materials,
      },
      direccaoArte: {
        estiloArtistico: deliverable.visualDNA.visualStyle,
        materiais: deliverable.visualDNA.materials,
        linguagemVisual: deliverable.creativeBrief.visualLanguage,
        atmosfera: deliverable.creativeBrief.artDirection,
        esteticaProducao: deliverable.creativeBrief.productionStyle,
      },
      movimento: {
        estiloAnimacao: deliverable.visualDNA.animationLanguage,
        composicaoQuadro: deliverable.visualDNA.composition,
        caracteristicasMovimento: deliverable.stopMotionSpec
          ? deliverable.stopMotionSpec.frameToFrameBehavior
          : deliverable.visualDNA.animationLanguage,
        transicoes: deliverable.globalContinuity.transitionGrammar,
      },
      principiosOrientadores: [
        ...deliverable.visualDNA.continuityRules,
        ...deliverable.visualDNA.preservationConstraints,
      ],
      approved: deliverable.visualDNA.approved,
      analysisSource:
        deliverable.visualDNA.analysisSource === 'gemini_multimodal'
          ? 'gemini_vision'
          : 'motor_especialista_local',
    },
    creativeBrief: deliverable.creativeBrief.creativeConcept,
    artDirectionSummary: deliverable.creativeBrief.artDirection,
    storyboard: deliverable.sceneList.map((sc, idx) => {
      const vp = deliverable.videoPrompts[idx];
      const ip = deliverable.imagePrompts[idx];
      return {
        id: sc.sceneId,
        sceneNumber: sc.sceneNumber,
        title: sc.sceneTitle,
        narrativePurpose: sc.narrativePurpose,
        durationSec: sc.durationSec,
        cameraFraming: `${sc.shotSize} · ${sc.cameraAngle}`,
        cameraMovement: sc.cameraMovement,
        subjectAction: sc.action,
        lighting: sc.lighting,
        materials: sc.materialDetails,
        environment: sc.environment,
        transition: sc.transition,
        continuityRequirements: sc.continuityRequirements,
        thumbnailUrl: sc.thumbnailUrl,
        keyframeImagePrompt: ip?.compiledPrompt ?? vp?.keyframeImageInstruction ?? '',
        videoAnimationPrompt: vp?.compiledPrompt ?? '',
        negativeConstraints: vp?.negativeConstraints ?? ip?.negativeConstraints ?? '',
        cameraInstructions: vp?.cameraAndLensInstruction ?? sc.lensCharacteristics,
        lightingInstructions: vp?.lightingAndMaterialInstruction ?? sc.lighting,
        continuityInstructions: vp?.sceneContinuityRequirements ?? sc.continuityRequirements,
        soundAtmosphereDirection: vp?.soundAndFoleyInstruction ?? sc.soundDirection,
      };
    }),
    productionNotes: [
      `Especialista: PULMA VIDEO DIRECTOR v1.0.0 (${deliverable.mode})`,
      `Controlo de Qualidade: ${deliverable.qualityAssessment.deterministicScore}/100 (${deliverable.qualityAssessment.checks.filter((c) => c.passed).length}/${deliverable.qualityAssessment.checks.length} verificações aprovadas)`,
      `Domínios de conhecimento aplicados: ${deliverable.projectInfo.knowledgeSourcesUsed.map((k) => k.domainName).join(', ')}`,
      deliverable.qualityAssessment.externalGenerationDisclaimer,
    ],
    status: 'em_producao',
  };
}
