import {
  EngineeredImagePromptSchema,
  type DirectorScene,
  type EngineeredImagePrompt,
  type GlobalContinuityDoc,
  type StopMotionSpecification,
  type StructuredVisualDNA,
} from '../../../src/schemas/videoDirectorSchema';
import { getVerifiedCapabilities } from './capabilityRegistry';

export function compileNanoBananaImagePrompt(params: {
  scene: DirectorScene;
  aspectRatio: string;
  visualDNA: StructuredVisualDNA;
  continuity: GlobalContinuityDoc;
  stopMotionSpec: StopMotionSpecification | null;
}): EngineeredImagePrompt {
  const { scene, aspectRatio, visualDNA, continuity, stopMotionSpec } = params;
  const cap = getVerifiedCapabilities('nano-banana');

  const baseSubject = `${scene.subject}. ${continuity.wardrobeOrPackagingLock}`;
  const refRoles =
    visualDNA.perReferenceAnalyses.length > 0
      ? visualDNA.perReferenceAnalyses
          .map(
            (r, i) =>
              `Reference ${String.fromCharCode(65 + i)} [${r.role}]: ${r.projectApplication} (${r.nonLiteralGuideline})`,
          )
          .join(' | ')
      : 'No external image uploaded; rely on explicit subject, lighting and material blocks below.';

  const styleDir = stopMotionSpec
    ? `${visualDNA.visualStyle} Physical miniature tabletop aesthetic with authentic handcrafted matte surfaces and grounded contact shadows.`
    : `${visualDNA.visualStyle} Editorial commercial studio photography finish with crisp micro-contrast.`;

  const preservation = `${visualDNA.preservationConstraints.join(' ')} Maintain strict consistency with ${continuity.projectId}.`;
  const negative = stopMotionSpec
    ? 'No CGI plastic sheen, no smooth motion blur, no floating shadows, no warped product cap/label, no embedded text, no watermark.'
    : 'No distorted proportions, no waxy airbrushed surfaces, no chaotic clutter, no random embedded text, no watermark.';

  const compiled = [
    `[NANO BANANA KEYFRAME · ${aspectRatio} · SCENE ${String(scene.sceneNumber).padStart(2, '0')} — ${scene.sceneTitle.toUpperCase()}]`,
    '',
    `1. BASE SUBJECT:\n${baseSubject}`,
    '',
    `2. REFERENCE IMAGE ROLES:\n${refRoles}`,
    '',
    `3. STYLE DIRECTION:\n${styleDir}`,
    '',
    `4. COMPOSITION:\n${scene.shotSize}. ${scene.composition}`,
    '',
    `5. CAMERA:\n${scene.lensCharacteristics}. Angle: ${scene.cameraAngle}. Static razor-sharp still frame (no motion blur).`,
    '',
    `6. LIGHTING:\n${scene.lighting}`,
    '',
    `7. MATERIALS:\n${scene.materialDetails}. Environment: ${scene.environment}`,
    '',
    `8. PRESERVATION CONSTRAINTS:\n${preservation}`,
    '',
    `9. NEGATIVE CONSTRAINTS:\n${negative}`,
  ].join('\n');

  return EngineeredImagePromptSchema.parse({
    promptId: `nb-${scene.sceneId}`,
    sceneId: scene.sceneId,
    sceneNumber: scene.sceneNumber,
    targetPlatformId: cap.platformId,
    targetPlatformName: cap.platformName,
    aspectRatio,
    baseSubjectInstructions: baseSubject,
    referenceImageRoles: refRoles,
    styleDirection: styleDir,
    composition: `${scene.shotSize}. ${scene.composition}`,
    camera: `${scene.lensCharacteristics}. Angle: ${scene.cameraAngle}.`,
    lighting: scene.lighting,
    materials: `${scene.materialDetails}. Environment: ${scene.environment}`,
    preservationConstraints: preservation,
    negativeConstraints: negative,
    compiledPrompt: compiled,
  });
}
