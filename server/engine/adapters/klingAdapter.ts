import {
  EngineeredVideoPromptSchema,
  type DirectorScene,
  type EngineeredVideoPrompt,
  type GlobalContinuityDoc,
  type StopMotionSpecification,
  type StructuredVisualDNA,
} from '../../../src/schemas/videoDirectorSchema';
import { getVerifiedCapabilities } from './capabilityRegistry';

export function compileKlingVideoPrompt(params: {
  scene: DirectorScene;
  aspectRatio: string;
  visualDNA: StructuredVisualDNA;
  continuity: GlobalContinuityDoc;
  stopMotionSpec: StopMotionSpecification | null;
}): EngineeredVideoPrompt {
  const { scene, aspectRatio, visualDNA, continuity, stopMotionSpec } = params;
  const cap = getVerifiedCapabilities('kling-ai');
  const effectiveRatio = cap.supportedRatios.includes(aspectRatio) ? aspectRatio : '9:16';
  const durationSec = Math.min(cap.maxDurationSec ?? 10, Math.max(5, scene.durationSec));

  // Kling uses dedicated negative prompt channel & trajectory-first structure (no audio tokens in main prompt)
  const negative = stopMotionSpec
    ? 'smooth 60fps interpolation, optical flow blur, plastic CGI shine, light flicker, jittery camera shake, deformed object, text, watermark'
    : 'warped geometry, flickering exposure, chaotic camera drift, waxy plastic texture, deformed hands/face, text, watermark';

  const startFrame = `Kling Start Frame: ${scene.shotSize} of ${scene.subject} inside ${scene.environment}. ${scene.composition}`;
  const endFrame = `Kling End Frame: ${scene.transition} Locked lighting axis (${continuity.keyLightDirection}).`;

  const videoAnim = [
    `[SUBJECT LOCK] ${continuity.subjectLock} ${continuity.wardrobeOrPackagingLock}.`,
    `[MOTION TRAJECTORY] ${scene.action} ${stopMotionSpec ? stopMotionSpec.frameToFrameBehavior : 'Controlled physical velocity with smooth deceleration.'}`,
    `[CAMERA VECTOR] ${scene.cameraMovement}. ${scene.shotSize}, ${scene.cameraAngle}, ${scene.lensCharacteristics}.`,
    `[LIGHTING & SURFACE] ${scene.lighting}. ${scene.materialDetails}. Environment: ${scene.environment}.`,
  ].join(' ');

  const compiled = [
    videoAnim,
    `[START/END ANCHOR] ${startFrame} -> ${endFrame}`,
    `[KLING NEGATIVE CHANNEL] ${negative}`,
  ].join('\n');

  return EngineeredVideoPromptSchema.parse({
    promptId: `kling-${scene.sceneId}`,
    sceneId: scene.sceneId,
    sceneNumber: scene.sceneNumber,
    durationSec,
    targetPlatformId: cap.platformId,
    targetPlatformName: cap.platformName,
    aspectRatio: effectiveRatio,
    keyframeImageInstruction: `Use standalone keyframe (${effectiveRatio}) matching ${scene.shotSize}, ${scene.materialDetails}, and ${continuity.colourTemperatureKelvin}.`,
    videoAnimationInstruction: videoAnim,
    startFrameInstruction: startFrame,
    endFrameInstruction: endFrame,
    cameraAndLensInstruction: `Vector: ${scene.cameraMovement} | ${scene.lensCharacteristics} | ${scene.cameraAngle}`,
    lightingAndMaterialInstruction: `${scene.lighting} | ${scene.materialDetails}`,
    sceneContinuityRequirements: `${visualDNA.preservationConstraints.join(' ')} ${scene.continuityRequirements}`,
    soundAndFoleyInstruction: `Nota externa (Kling sem campo de áudio nativo neste perfil): aplicar na pós-produção — ${scene.soundDirection}`,
    negativeConstraints: negative,
    compiledPrompt: compiled,
  });
}
