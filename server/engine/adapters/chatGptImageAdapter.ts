import {
  EngineeredImagePromptSchema,
  type DirectorScene,
  type EngineeredImagePrompt,
  type GlobalContinuityDoc,
  type StopMotionSpecification,
  type StructuredVisualDNA,
} from '../../../src/schemas/videoDirectorSchema';
import { getVerifiedCapabilities } from './capabilityRegistry';

export function compileChatGptImagePrompt(params: {
  scene: DirectorScene;
  aspectRatio: string;
  visualDNA: StructuredVisualDNA;
  continuity: GlobalContinuityDoc;
  stopMotionSpec: StopMotionSpecification | null;
}): EngineeredImagePrompt {
  const { scene, aspectRatio, visualDNA, continuity, stopMotionSpec } = params;
  const cap = getVerifiedCapabilities('gpt-image');

  const baseSubject = `${continuity.subjectLock} ${continuity.wardrobeOrPackagingLock}`;
  const refRoles =
    visualDNA.perReferenceAnalyses.length > 0
      ? visualDNA.perReferenceAnalyses.map((r) => `${r.role}: ${r.projectApplication}`).join(' | ')
      : 'Standalone prompt with explicit material and lighting lock.';

  const compiled = `Clean ${aspectRatio} ${stopMotionSpec ? 'handcrafted stop-motion tabletop photograph' : 'editorial studio photograph'}. Subject: ${baseSubject}. Framing: ${scene.shotSize}, ${scene.composition}. Camera: ${scene.lensCharacteristics}, ${scene.cameraAngle}. Lighting: ${scene.lighting}. Materials & Set: ${scene.materialDetails} inside ${scene.environment}. Keep typography zones unobstructed with zero unintended embedded letters.`;

  return EngineeredImagePromptSchema.parse({
    promptId: `gpt-image-img-${scene.sceneId}`,
    sceneId: scene.sceneId,
    sceneNumber: scene.sceneNumber,
    targetPlatformId: cap.platformId,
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
    negativeConstraints: '',
    compiledPrompt: compiled,
  });
}
