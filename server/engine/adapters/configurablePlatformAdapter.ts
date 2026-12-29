import {
  EngineeredImagePromptSchema,
  EngineeredVideoPromptSchema,
  type DirectorScene,
  type EngineeredImagePrompt,
  type EngineeredVideoPrompt,
  type GlobalContinuityDoc,
  type StopMotionSpecification,
  type StructuredVisualDNA,
} from '../../../src/schemas/videoDirectorSchema';
import { getVerifiedCapabilities } from './capabilityRegistry';

export function compileConfigurableVideoPrompt(params: {
  platformId: string;
  platformName: string;
  scene: DirectorScene;
  aspectRatio: string;
  visualDNA: StructuredVisualDNA;
  continuity: GlobalContinuityDoc;
  stopMotionSpec: StopMotionSpecification | null;
}): EngineeredVideoPrompt {
  const { platformId, platformName, scene, aspectRatio, visualDNA, continuity, stopMotionSpec } = params;
  const cap = getVerifiedCapabilities(platformId, platformName, 'video');
  const effectiveRatio = cap.supportedRatios.includes(aspectRatio) ? aspectRatio : cap.supportedRatios[0] || '16:9';
  const durationSec = Math.min(cap.maxDurationSec ?? 8, scene.durationSec);

  // Runway Gen-3 affirmative camera-first rule (no negative prompt channel)
  const videoAnim =
    platformId === 'runway-gen3'
      ? `Camera: ${scene.cameraMovement}, ${scene.lensCharacteristics}, ${scene.cameraAngle}. ${scene.subject}. ${scene.action} ${stopMotionSpec ? `Stepped tactile 12fps rhythm, matte artisanal surfaces with constant flicker-free ${continuity.colourTemperatureKelvin} light and grounded contact shadows.` : `Steady physical studio motion, ${scene.lighting}.`} Set in ${scene.environment} with ${scene.materialDetails}.`
      : `[${platformName.toUpperCase()} · ${effectiveRatio} · ${durationSec}s] Subject: ${continuity.subjectLock}. Action: ${scene.action} Camera: ${scene.cameraMovement} (${scene.lensCharacteristics}, ${scene.cameraAngle}). Lighting: ${scene.lighting}. Materials: ${scene.materialDetails}. Environment: ${scene.environment}.`;

  const negative = cap.supportsNegativePrompt
    ? `No flickering exposure, no warped proportions, no random text, no watermark${stopMotionSpec ? ', no 60fps smooth CGI blur' : ''}.`
    : '';

  const startFrame = `Start (${effectiveRatio}): ${scene.shotSize}, ${scene.subject}, ${scene.environment}.`;
  const endFrame = `End (${durationSec}s): ${scene.transition}`;

  return EngineeredVideoPromptSchema.parse({
    promptId: `${platformId}-${scene.sceneId}`,
    sceneId: scene.sceneId,
    sceneNumber: scene.sceneNumber,
    durationSec,
    targetPlatformId: platformId,
    targetPlatformName: cap.platformName,
    aspectRatio: effectiveRatio,
    keyframeImageInstruction: `Standalone still (${effectiveRatio}): ${scene.shotSize}, ${scene.subject}, ${scene.materialDetails}, ${scene.lighting}.`,
    videoAnimationInstruction: videoAnim,
    startFrameInstruction: startFrame,
    endFrameInstruction: endFrame,
    cameraAndLensInstruction: `${scene.cameraMovement} | ${scene.lensCharacteristics}`,
    lightingAndMaterialInstruction: `${scene.lighting} | ${scene.materialDetails}`,
    sceneContinuityRequirements: `${visualDNA.preservationConstraints.join(' ')} ${scene.continuityRequirements}`,
    soundAndFoleyInstruction: `Pós-produção sonora: ${scene.soundDirection}`,
    negativeConstraints: negative,
    compiledPrompt: negative ? `${videoAnim}\n[AVOID] ${negative}` : videoAnim,
  });
}

export function compileConfigurableImagePrompt(params: {
  platformId: string;
  platformName: string;
  scene: DirectorScene;
  aspectRatio: string;
  visualDNA: StructuredVisualDNA;
  continuity: GlobalContinuityDoc;
  stopMotionSpec: StopMotionSpecification | null;
}): EngineeredImagePrompt {
  const { platformId, platformName, scene, aspectRatio, visualDNA, continuity, stopMotionSpec } = params;
  const cap = getVerifiedCapabilities(platformId, platformName, 'image');

  const baseSubject = `${continuity.subjectLock} ${continuity.wardrobeOrPackagingLock}`;
  const refRoles =
    visualDNA.perReferenceAnalyses.length > 0
      ? visualDNA.perReferenceAnalyses.map((r) => `${r.role}: ${r.projectApplication}`).join(' | ')
      : 'Standalone prompt with explicit material and lighting lock.';

  const negative = cap.supportsNegativePrompt
    ? stopMotionSpec
      ? 'plastic CGI, glossy shine, 60fps blur, text, watermark'
      : 'distorted proportions, waxy skin, clutter, text, watermark'
    : '';

  const compiled =
    platformId === 'midjourney-v7'
      ? `${scene.shotSize}, ${scene.subject}, ${scene.environment}, ${scene.materialDetails}, ${scene.lighting}, ${scene.lensCharacteristics}, ${stopMotionSpec ? 'tactile handmade miniature stop-motion still, matte clay and cut paper' : 'editorial commercial photography'} --ar ${aspectRatio} --stylize 150${negative ? ` --no ${negative}` : ''}`
      : `Clean ${aspectRatio} ${stopMotionSpec ? 'handcrafted stop-motion tabletop photograph' : 'editorial studio photograph'}. Subject: ${baseSubject}. Framing: ${scene.shotSize}, ${scene.composition}. Camera: ${scene.lensCharacteristics}, ${scene.cameraAngle}. Lighting: ${scene.lighting}. Materials & Set: ${scene.materialDetails} inside ${scene.environment}.`;

  return EngineeredImagePromptSchema.parse({
    promptId: `${platformId}-img-${scene.sceneId}`,
    sceneId: scene.sceneId,
    sceneNumber: scene.sceneNumber,
    targetPlatformId: platformId,
    targetPlatformName: cap.platformName,
    aspectRatio,
    baseSubjectInstructions: baseSubject,
    referenceImageRoles: refRoles,
    styleDirection: visualDNA.visualStyle,
    composition: `${scene.shotSize}. ${scene.composition}`,
    camera: `${scene.lensCharacteristics}, ${scene.cameraAngle}`,
    lighting: scene.lighting,
    materials: scene.materialDetails,
    preservationConstraints: visualDNA.preservationConstraints.join(' '),
    negativeConstraints: negative,
    compiledPrompt: compiled,
  });
}
