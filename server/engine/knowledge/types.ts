export interface StructuredExample {
  scenario: string;
  weakApproach: string;
  strongApproach: string;
}

export interface KnowledgeDomainModule {
  domainId: string;
  domainName: string;
  version: string;
  sourceNotice: string;
  applicableModes: Array<'commercial_video' | 'stop_motion' | 'motion_design' | 'product_film' | 'cinematography'>;
  priority: number;
  specialistInstructions: string[];
  technicalPrinciples: string[];
  productionConstraints: string[];
  structuredExamples: StructuredExample[];
  qualityRequirements: string[];
  evaluationCriteria: string[];
}
