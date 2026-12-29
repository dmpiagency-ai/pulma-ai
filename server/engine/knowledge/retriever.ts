import type { KnowledgeDomainModule } from './types';
import type { VideoDirectorMode } from '../../../src/schemas/videoDirectorSchema';
import { commercialAdvertisingDomain } from './domains/commercialAdvertising';
import { creativeArtDirectionDomain } from './domains/creativeArtDirection';
import { visualStorytellingDomain } from './domains/visualStorytelling';
import { stopMotionProductionDomain } from './domains/stopMotionProduction';
import { cinematographyDomain } from './domains/cinematography';
import { motionDesignDomain } from './domains/motionDesign';
import { storyboardConstructionDomain } from './domains/storyboardConstruction';
import { aiVideoPromptEngineeringDomain } from './domains/aiVideoPromptEngineering';
import { aiImagePromptEngineeringDomain } from './domains/aiImagePromptEngineering';
import { visualContinuityDomain } from './domains/visualContinuity';

export const ALL_KNOWLEDGE_DOMAINS: KnowledgeDomainModule[] = [
  commercialAdvertisingDomain,
  creativeArtDirectionDomain,
  visualStorytellingDomain,
  stopMotionProductionDomain,
  cinematographyDomain,
  motionDesignDomain,
  storyboardConstructionDomain,
  aiVideoPromptEngineeringDomain,
  aiImagePromptEngineeringDomain,
  visualContinuityDomain,
];

export interface RetrievedKnowledgePack {
  modules: KnowledgeDomainModule[];
  trace: Array<{
    domainId: string;
    domainName: string;
    principlesAppliedCount: number;
    constraintsAppliedCount: number;
  }>;
  compiledConstraints: string[];
  compiledInstructions: string[];
}

export function retrieveSpecialistKnowledge(params: {
  mode: VideoDirectorMode;
  hasImageReferences: boolean;
  intention: string;
}): RetrievedKnowledgePack {
  const lowerIntention = params.intention.toLowerCase();
  const wantsStopMotion =
    params.mode === 'stop_motion' || /stop[- ]?motion|argila|clay|papel|paper|maquete|miniatur/.test(lowerIntention);
  const wantsMotion =
    params.mode === 'motion_design' || /motion|keyframe|after effects|tipografia cin[eé]tica|3d/.test(lowerIntention);

  const selected = ALL_KNOWLEDGE_DOMAINS.filter((mod) => {
    if (mod.domainId === 'stop-motion-production') return wantsStopMotion;
    if (mod.domainId === 'motion-design') return wantsMotion || mod.applicableModes.includes(params.mode);
    if (mod.domainId === 'ai-image-prompt-engineering') return true;
    return mod.applicableModes.includes(params.mode);
  }).sort((a, b) => b.priority - a.priority);

  return {
    modules: selected,
    trace: selected.map((m) => ({
      domainId: m.domainId,
      domainName: m.domainName,
      principlesAppliedCount: m.technicalPrinciples.length,
      constraintsAppliedCount: m.productionConstraints.length,
    })),
    compiledConstraints: selected.flatMap((m) => m.productionConstraints),
    compiledInstructions: selected.flatMap((m) => m.specialistInstructions),
  };
}

export function getKnowledgeCatalogSummary() {
  return ALL_KNOWLEDGE_DOMAINS.map((d) => ({
    domainId: d.domainId,
    domainName: d.domainName,
    version: d.version,
    sourceNotice: d.sourceNotice,
    applicableModes: d.applicableModes,
    instructionsCount: d.specialistInstructions.length,
    principlesCount: d.technicalPrinciples.length,
    constraintsCount: d.productionConstraints.length,
    examplesCount: d.structuredExamples.length,
    qualityRequirementsCount: d.qualityRequirements.length,
    evaluationCriteria: d.evaluationCriteria,
  }));
}
