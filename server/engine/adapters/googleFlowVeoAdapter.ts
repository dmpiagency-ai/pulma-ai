import {
  EngineeredVideoPromptSchema,
  type DirectorScene,
  type EngineeredVideoPrompt,
  type GlobalContinuityDoc,
  type StopMotionSpecification,
  type StructuredVisualDNA,
} from '../../../src/schemas/videoDirectorSchema';
import { getVerifiedCapabilities } from './capabilityRegistry';

export function compileGoogleFlowVeoVideoPrompt(params: {
  scene: DirectorScene;
  aspectRatio: string;
  visualDNA: StructuredVisualDNA;
  continuity: GlobalContinuityDoc;
  stopMotionSpec: StopMotionSpecification | null;
}): EngineeredVideoPrompt {
  const { scene, aspectRatio, visualDNA, continuity, stopMotionSpec } = params;
  const cap = getVerifiedCapabilities('google-flow-veo');
  const portraitRatios = ['4:5', '3:4', '2:3', '9:16'];
  const effectiveRatio = cap.supportedRatios.includes(aspectRatio)
    ? aspectRatio
    : portraitRatios.includes(aspectRatio)
      ? '9:16'
      : '16:9';
  const durationSec = Math.min(cap.maxDurationSec ?? 8, scene.durationSec);

  const negative = [
    stopMotionSpec
      ? 'No 60fps smooth digital interpolation, no optical-flow motion blur, no glossy CGI plastic surface, no flickering studio light, no floating ungrounded shadows'
      : 'No warped subject geometry, no flickering exposure, no erratic camera shake, no synthetic plastic sheen',
    'no embedded random text, no watermarks, no deformed logos',
  ].join(', ');

  const startFrame = `Start frame (t=0.0s): ${scene.shotSize}, ${scene.cameraAngle}. ${scene.subject} anchored within ${scene.environment}. Composition: ${scene.composition} Lighting locked at ${continuity.colourTemperatureKelvin} (${continuity.keyLightDirection}).`;
  const endFrame = `End frame (t=${durationSec}.0s): Resting geometry prepared for transition — ${scene.transition} Subject silhouette, material texture and lighting axis remain identical to t=0.0s.`;

  const keyframeInstr = `Generate crisp standalone still keyframe (${effectiveRatio}) for Scene ${String(scene.sceneNumber).padStart(2, '0')} (${scene.sceneTitle}): ${scene.shotSize}, ${scene.lensCharacteristics}. Subject invariant lock: ${continuity.subjectLock} ${continuity.wardrobeOrPackagingLock}. Materials: ${scene.materialDetails}. Environment: ${scene.environment}. Lighting: ${scene.lighting}. Zero motion blur, zero text.`;

  const animationInstr = stopMotionSpec
    ? `Google Flow / Veo (${effectiveRatio}, ${durationSec}s, handmade stop-motion shoot). Shot & Lens: ${scene.shotSize}, ${scene.cameraAngle}, ${scene.lensCharacteristics}. Subject Invariant Lock: ${continuity.subjectLock} ${continuity.wardrobeOrPackagingLock}. Physical Action & Frame Cadence: ${scene.action} ${stopMotionSpec.frameToFrameBehavior} ${stopMotionSpec.objectMovement} Camera Support: ${scene.cameraMovement} (${stopMotionSpec.cameraStability}). Environment & Materials: ${scene.environment} ${scene.materialDetails}. Constant Lighting: ${scene.lighting} ${stopMotionSpec.lightingConsistency}. Diegetic Sound: ${scene.soundDirection}.`
    : `Google Flow / Veo (${effectiveRatio}, ${durationSec}s commercial studio shot). Shot & Lens: ${scene.shotSize}, ${scene.cameraAngle}, ${scene.lensCharacteristics}. Subject Invariant Lock: ${continuity.subjectLock} ${continuity.wardrobeOrPackagingLock}. Action: ${scene.action} Camera Motion: ${scene.cameraMovement}. Environment & Materials: ${scene.environment} ${scene.materialDetails}. Lighting: ${scene.lighting}. Audio/Atmosphere: ${scene.soundDirection}.`;

  const compiled = [
    animationInstr,
    '',
    `[START FRAME] ${startFrame}`,
    `[END FRAME] ${endFrame}`,
    `[PRESERVATION & CONTINUITY] ${visualDNA.preservationConstraints.join(' ')} ${scene.continuityRequirements}`,
    `[AVOID] ${negative}`,
  ].join('\n');

  return EngineeredVideoPromptSchema.parse({
    promptId: `veo-${scene.sceneId}`,
    sceneId: scene.sceneId,
    sceneNumber: scene.sceneNumber,
    durationSec,
    targetPlatformId: cap.platformId,
    targetPlatformName: cap.platformName,
    aspectRatio: effectiveRatio,
    keyframeImageInstruction: keyframeInstr,
    videoAnimationInstruction: animationInstr,
    startFrameInstruction: startFrame,
    endFrameInstruction: endFrame,
    cameraAndLensInstruction: `${scene.shotSize} | ${scene.cameraAngle} | ${scene.cameraMovement} | ${scene.lensCharacteristics}`,
    lightingAndMaterialInstruction: `${scene.lighting} | Materiais: ${scene.materialDetails}`,
    sceneContinuityRequirements: scene.continuityRequirements,
    soundAndFoleyInstruction: scene.soundDirection,
    negativeConstraints: negative,
    compiledPrompt: compiled,
  });
}
