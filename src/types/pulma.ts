import type { ReferenceRoleId, VideoDirectorDeliverable } from '../schemas/videoDirectorSchema';
import type {
  AssetClassificationCategory,
  AssetUsageMode,
  PulmaPipelineDeliverable,
  VerifiedAssetProfile,
} from '../schemas/assetIntelligenceSchema';
import type { VreDeliverable } from '../schemas/visualReverseEngineeringSchema';
import type { AnimationDeliverable } from '../schemas/animationEngineeringSchema';
import type {
  CreativeIntensity,
  ShortcutEngineDeliverable,
} from '../schemas/shortcutPackSchema';

export type SpecialistId =
  | 'video-direction'
  | 'graphic-design'
  | 'image-prompt'
  | 'stop-motion'
  | 'product-advertising'
  | 'motion-design'
  | 'cinematography'
  | 'brand-visual-system'
  | 'visual-reverse-engineering';

export type WorkspaceType = 'video' | 'design' | 'image';

export type AspectRatioOption =
  | '1:1'
  | '4:5'
  | '9:16'
  | '3:4'
  | '16:9'
  | '4:3'
  | '3:2'
  | '2:3'
  | '21:9';

export type ReferenceRole =
  | ReferenceRoleId
  | 'brand_logo'
  | 'Iluminação'
  | 'Composição'
  | 'Paleta Cromática'
  | 'Sujeito / Produto'
  | 'Textura & Materiais'
  | 'Storyboard';

export interface ProductionQuestion {
  id: string;
  label: string;
  placeholder: string;
  options?: string[];
}

export interface SpecialistDefinition {
  id: SpecialistId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  heroThumbnail: string;
  accentLabel: string;
  workspaceType: WorkspaceType;
  supportedTaskTypes: string[];
  requiredInputs: string[];
  optionalInputs: string[];
  processingStages: string[];
  skills: string[];
  productionQuestions: ProductionQuestion[];
  outputStructure: string[];
  qualityChecks: string[];
  supportedPlatforms: string[];
  defaultObjective: string;
  defaultDurationSec: number;
  defaultSceneCount: number;
}

export interface ExternalPlatformCapability {
  id: string;
  name: string;
  category: 'video' | 'image';
  vendor: string;
  officialUrl: string;
  availabilityNotePtMz: string;
  supportedRatios: AspectRatioOption[];
  maxDurationSec?: number;
  supportsNegativePrompt: boolean;
  supportsKeyframeReference: boolean;
  supportsCameraSyntax: boolean;
  continuityMechanism: string;
  promptSyntaxStyle: string;
  notes: string;
  isCustom?: boolean;
}

export type PulmaCapabilityId =
  | 'commercial-ad-design'
  | 'visual-reverse-engineering'
  | 'animation-engineering'
  | 'creative-shortcuts';

export interface VisualReferenceItem {
  id: string;
  name: string;
  dataUrl: string;
  role: ReferenceRole;
  description: string;
  extractedColors: string[];
  contrastLabel: string;
  aspectLabel: string;
  usageMode?: AssetUsageMode;
  ocrTextHint?: string;
  detectedCategory?: AssetClassificationCategory;
  mediaKind?: 'image' | 'video' | 'audio' | 'document';
  mimeType?: string;
  serverMediaId?: string;
  fileSizeBytes?: number;
}

export interface ColorSwatch {
  hex: string;
  nome: string;
}

export interface VisualDNAReport {
  composicao: {
    layout: string;
    posicionamentoSujeito: string;
    hierarquiaVisual: string;
    espacoNegativo: string;
    enquadramento: string;
  };
  cor: {
    coresDominantes: ColorSwatch[];
    coresSecundarias: ColorSwatch[];
    contraste: string;
    relacoesCromaticas: string;
    tratamentoFundo: string;
  };
  tipografia: {
    caracteristicas: string;
    hierarquia: string;
    peso: string;
    alinhamento: string;
    posicionamentoTexto: string;
  };
  fotografia: {
    iluminacao: string;
    lente: string;
    perspectiva: string;
    profundidadeCampo: string;
    anguloCamara: string;
    textura: string;
  };
  direccaoArte: {
    estiloArtistico: string;
    materiais: string;
    linguagemVisual: string;
    atmosfera: string;
    esteticaProducao: string;
  };
  movimento: {
    estiloAnimacao: string;
    composicaoQuadro: string;
    caracteristicasMovimento: string;
    transicoes: string;
  };
  principiosOrientadores: string[];
  approved: boolean;
  analysisSource: 'gemini_vision' | 'motor_especialista_local';
}

export interface StoryboardScene {
  id: string;
  sceneNumber: number;
  title: string;
  narrativePurpose: string;
  durationSec: number;
  cameraFraming: string;
  cameraMovement: string;
  subjectAction: string;
  lighting: string;
  materials: string;
  environment: string;
  transition: string;
  continuityRequirements: string;
  thumbnailUrl?: string;
  keyframeImagePrompt: string;
  videoAnimationPrompt: string;
  negativeConstraints: string;
  cameraInstructions: string;
  lightingInstructions: string;
  continuityInstructions: string;
  soundAtmosphereDirection: string;
}

export interface DesignColorItem {
  hex: string;
  role: string;
  usage: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface GraphicDesignBrief {
  brandIdentity: string;
  communicationObjective: string;
  targetAudience: string;
  productPositioning: string;
  creativeConcept: string;
  visualDirection: string;
  colorPalette: DesignColorItem[];
  typographyDirection: {
    displayFont: string;
    bodyFont: string;
    hierarchyRules: string;
    alignment: string;
  };
  layoutSpecification: {
    gridSystem: string;
    margins: string;
    focalZones: string;
    formatRatio: string;
  };
  textContent: {
    headline: string;
    subheadline: string;
    bodyCopy: string;
    cta: string;
  };
  imageGenerationPrompt: string;
  designConstraints: string[];
  productionChecklist: ChecklistItem[];
}

export interface ImagePromptSpec {
  unchangedElements: string[];
  changedElements: string[];
  customUnchanged: string;
  customChanged: string;
  subjectPreservation: string;
  referenceImageRoles: string;
  requiredVisualChanges: string;
  camera: string;
  composition: string;
  lighting: string;
  materials: string;
  quality: string;
  negativeConstraints: string;
  modelVariants: Record<string, string>;
}

export interface VideoSettings {
  durationSec: number;
  sceneCount: number;
  cameraMovementPreference: string;
  narrativeStyle: string;
  continuityRequirements: string;
}

export interface AssistantHistoryMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  appliedChanges?: string[];
  timestamp: string;
}

export interface PulmaProject {
  id: string;
  name: string;
  specialistId: SpecialistId;
  objective: string;
  intention: string;
  answers: Record<string, string>;
  references: VisualReferenceItem[];
  referenceUrl: string;
  platformId: string;
  format: AspectRatioOption;
  videoSettings?: VideoSettings;
  visualDNA: VisualDNAReport | null;
  creativeBrief: string;
  artDirectionSummary: string;
  storyboard: StoryboardScene[];
  designBrief?: GraphicDesignBrief;
  imagePromptSpec?: ImagePromptSpec;
  directorDeliverable?: VideoDirectorDeliverable;
  assetProfile?: VerifiedAssetProfile;
  pipelineDeliverable?: PulmaPipelineDeliverable;
  vreDeliverable?: VreDeliverable;
  animationDeliverable?: AnimationDeliverable;
  routedCapability?: PulmaCapabilityId;
  loadedSkillFiles?: string[];
  executionMode?: 'deterministic_specialist_compiler' | 'gemini_live_multimodal';
  honestExecutionNoticePtMz?: string;
  activeShortcuts?: string[];
  creativeIntensity?: CreativeIntensity;
  shortcutDeliverable?: ShortcutEngineDeliverable;
  productionNotes: string[];
  assistantHistory: AssistantHistoryMessage[];
  thumbnailUrl: string;
  isDemo: boolean;
  isUnlocked: boolean;
  status: 'rascunho' | 'analisado' | 'em_producao' | 'concluido';
  createdAt: string;
  updatedAt: string;
}

export interface InspirationItem {
  id: string;
  title: string;
  category:
    | 'Publicidade Comercial'
    | 'Identidades Visuais Premium'
    | 'Campanhas Stop-Motion'
    | 'Motion Graphics'
    | 'Fotografia Editorial'
    | 'Storytelling de Produto';
  specialistId: SpecialistId;
  platformId: string;
  format: AspectRatioOption;
  imageUrl: string;
  summary: string;
  dnaHighlights: { label: string; value: string }[];
  palette: string[];
  promptExcerpt: string;
  suggestedIntention: string;
}

export interface PulmaHistoryEntry {
  id: string;
  timestamp: string;
  actionType:
    | 'prompt_compiled'
    | 'prompt_copied'
    | 'shortcut_template_copied'
    | 'project_saved'
    | 'project_deleted';
  title: string;
  capabilityUsed: PulmaCapabilityId;
  targetAdapterName: string;
  executionMode:
    | 'deterministic_specialist_compiler'
    | 'gemini_live_multimodal'
    | 'curated_template';
  projectId?: string;
  promptPreview?: string;
  fullPromptText?: string;
}

export interface ServerHealthStatus {
  ok: boolean;
  persistence: 'server_json' | 'local_only';
  geminiConfigured: boolean;
  paymentGatewayConfigured: boolean;
  currency: 'MZN';
  projectCount?: number;
  historyCount?: number;
  gemini?: {
    configured: boolean;
    status: 'OPERATIONAL' | 'NOT_CONFIGURED';
    model: string;
    statusMessagePtMz: string;
  };
  skills?: Array<{
    id: string;
    namePtMz: string;
    sourcePath: string;
    version: string;
    status: 'OPERATIONAL' | 'MISSING';
    filesVerified: number;
    summaryPtMz: string;
  }>;
  capabilityMatrix?: Array<{
    id: string;
    labelPtMz: string;
    status: 'OPERATIONAL' | 'NOT_CONFIGURED' | 'NOT_IMPLEMENTED';
    notePtMz: string;
  }>;
  adaptersCount?: number;
}
