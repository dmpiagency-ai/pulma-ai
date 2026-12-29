import {
  PulmaPipelineDeliverableSchema,
  type PipelineQualityCheckItem,
  type PipelineQualityReport,
  type PipelineStepRecord,
  type PulmaCreativeDirectionDoc,
  type PulmaPipelineDeliverable,
  type TextSafeLayoutBlueprint,
  type VerifiedAssetProfile,
} from '../../src/schemas/assetIntelligenceSchema';
import { getSpecialistById } from '../../src/data/specialists';
import type {
  AspectRatioOption,
  PulmaProject,
  VisualReferenceItem,
} from '../../src/types/pulma';
import { extractVerifiedAssetProfile } from './assetIntelligence';
import {
  analyzeAndUpgradeExistingPrompt,
  buildPulmaCreativeDirection,
  buildTextSafeLayoutBlueprint,
  compileCommercialPostReadyPromptWithLiveSkill,
  selectCommercialAdArchetype,
  taskRequiresLayoutBlueprint,
} from './knowledge/commercialAdKnowledge';
import {
  compilePromptWithModelAdapter,
  getModelAdapter,
  listModelAdapters,
} from './adapters/modelAdapterRegistry';
import {
  mapDeliverableToProjectPatch,
  runPulmaVideoDirector,
} from './videoDirector';
import { runAnimationEngineer } from './animationEngineer';
import { orchestrateSpecialistCapability } from './specialistOrchestrator';
import { loadCommercialAdSkillPack } from './knowledge/skillRegistryLoader';
import { resolveVreRoutingDecision } from './vreRouter';
import { runVisualReverseEngineering } from './visualReverseEngineer';
import type { AnimationDeliverable } from '../../src/schemas/animationEngineeringSchema';
import type {
  VreDeliverable,
  VreMode,
  VreOutputStrategy,
} from '../../src/schemas/visualReverseEngineeringSchema';
import type {
  CreativeIntensity,
  ShortcutEngineDeliverable,
} from '../../src/schemas/shortcutPackSchema';
import { parseShortcutCommands } from '../../src/data/shortcutPacks/presetsAndIndex';
import { runCreativeShortcutEngine } from './creativeShortcutEngine';

export interface PulmaPipelineInput {
  projectId: string;
  projectName: string;
  specialistId: string;
  objective: string;
  idea: string;
  answers?: Record<string, string>;
  references?: VisualReferenceItem[];
  referenceUrl?: string;
  platformId?: string;
  format?: AspectRatioOption;
  durationSec?: number;
  sceneCount?: number;
  fallbackThumb?: string;
  confirmedOverrides?: Partial<{
    product: string;
    brand: string;
    price: string;
    contact: string;
    promotionalInfo: string;
  }>;
  vreMode?: VreMode;
  vreOutputStrategy?: VreOutputStrategy;
  shortcutCommands?: string[];
  creativeIntensity?: CreativeIntensity;
  selectedConceptIndex?: number;
  useLiveApi?: boolean;
}

export interface PulmaPipelineResult {
  valid: boolean;
  deliverable?: PulmaPipelineDeliverable;
  projectPatch?: Partial<PulmaProject>;
  validationErrors?: string[];
}

function verifyPipelineQuality(params: {
  assetProfile: VerifiedAssetProfile;
  rawReferences: VisualReferenceItem[];
  creativeDirection: PulmaCreativeDirectionDoc;
  layoutBlueprint: TextSafeLayoutBlueprint;
  compiledPrompt: PulmaPipelineDeliverable['compiledPrompt'];
}): PipelineQualityReport {
  const { assetProfile, rawReferences, creativeDirection, layoutBlueprint, compiledPrompt } =
    params;
  const cf = assetProfile.confirmedFacts;
  const checks: PipelineQualityCheckItem[] = [];

  // 1. Factual non-invention check
  const inferredValues = assetProfile.inferredInformation.map((i) => i.possibleValue.toLowerCase());
  const exactCopyBlob = Object.values(layoutBlueprint.exactCopy).join(' ').toLowerCase();
  const leakedInferences = inferredValues.filter((val) => {
    if (!val || val.length < 3) return false;
    // Skip if the same value actually exists in confirmedFacts
    const confirmedBlob = [
      cf.product?.value || '',
      cf.service?.value || '',
      cf.brandName?.value || '',
      cf.regularPrice?.value || '',
      cf.promotionalPrice?.value || '',
      ...cf.allPriceItems.map((p) => p.value),
      ...cf.contacts.map((c) => c.value),
      ...cf.addresses.map((a) => a.value),
    ]
      .join(' ')
      .toLowerCase();
    if (confirmedBlob.includes(val)) return false;
    return exactCopyBlob.includes(val);
  });

  const confirmedPriceMissing =
    Boolean(cf.promotionalPrice?.value) &&
    !layoutBlueprint.exactCopy.priceDisplay.includes(cf.promotionalPrice!.value);
  const confirmedContactMissing =
    cf.contacts.length > 0 && !layoutBlueprint.exactCopy.contactLine.includes(cf.contacts[0].value);

  const factualAccuracyPassed =
    leakedInferences.length === 0 && !confirmedPriceMissing && !confirmedContactMissing;
  checks.push({
    id: 'check_factual_non_invention',
    label: 'Fidelidade factual e não invenção',
    passed: factualAccuracyPassed,
    details: factualAccuracyPassed
      ? 'Nenhum facto inferido foi promovido a confirmado; preços e contactos confirmados preservados verbatim.'
      : `Ajuste necessário: inferências vazadas=[${leakedInferences.join(', ')}] preçoAusente=${confirmedPriceMissing} contactoAusente=${confirmedContactMissing}`,
  });

  // 2. Zero unauthorized style leakage from source_material assets
  const styleRefColors = new Set<string>();
  for (const r of rawReferences) {
    if (r.usageMode === 'style_reference') {
      for (const h of r.extractedColors || []) {
        if (/^#[0-9A-Fa-f]{6}$/.test(h)) styleRefColors.add(h.toUpperCase());
      }
    }
  }
  const sourceAssetColors = new Set<string>();
  for (const r of rawReferences) {
    if (r.usageMode !== 'style_reference') {
      for (const h of r.extractedColors || []) {
        const up = h.toUpperCase();
        if (/^#[0-9A-Fa-f]{6}$/.test(up) && !styleRefColors.has(up)) {
          sourceAssetColors.add(up);
        }
      }
    }
  }

  const canvasHexes = [
    creativeDirection.canvasColourSystem.primaryBgHex.toUpperCase(),
    creativeDirection.canvasColourSystem.secondarySurfaceHex.toUpperCase(),
    creativeDirection.canvasColourSystem.accentHex.toUpperCase(),
  ];

  // If styleSource is pulma_internal_knowledge, canvasHexes must NOT match any unique hex of source_material assets
  const leakedSourceHexes =
    creativeDirection.styleSource === 'explicit_user_style_reference'
      ? canvasHexes.filter((h) => sourceAssetColors.has(h) && !styleRefColors.has(h))
      : canvasHexes.filter((h) => sourceAssetColors.has(h));

  const styleExtractionViolations = assetProfile.assets.filter(
    (a) => a.usageMode === 'source_material' && (a.styleExtractionAllowed || a.extractedStylePrinciples.length > 0),
  );
  const zeroUnauthorizedStyleLeakage =
    leakedSourceHexes.length === 0 && styleExtractionViolations.length === 0;
  checks.push({
    id: 'check_zero_unauthorized_style_leakage',
    label: 'Isolamento estrito entre material de origem e direcção criativa',
    passed: zeroUnauthorizedStyleLeakage,
    details: zeroUnauthorizedStyleLeakage
      ? creativeDirection.styleSource === 'explicit_user_style_reference'
        ? 'Estilo extraído apenas da imagem explicitamente autorizada como referência de estilo.'
        : 'Nenhuma cor de fundo, layout ou estética foi herdada de materiais de origem do utilizador.'
      : `Fuga de estilo detectada: cores=[${leakedSourceHexes.join(', ')}] violações=${styleExtractionViolations.length}`,
  });

  // 3. Product & brand preservation check
  const hasProductAsset = assetProfile.assets.some(
    (a) => a.category === 'PRODUCT_IMAGE' || a.category === 'EXISTING_ADVERTISEMENT',
  );
  const hasProductPreservation =
    !hasProductAsset ||
    /preserv|exact identity|packaging/i.test(compiledPrompt.promptText);
  const hasLogoPreservation =
    !cf.hasOriginalLogo ||
    (/log[oó]tipo|logo/i.test(layoutBlueprint.editableLogoPreservationRule) &&
      /log[oó]tipo|logo/i.test(compiledPrompt.assetRoleBindings.join(' ')));
  const productAndBrandPreserved = hasProductPreservation && hasLogoPreservation;
  checks.push({
    id: 'check_product_and_logo_preservation',
    label: 'Preservação de produto e logótipo original',
    passed: productAndBrandPreserved,
    details: productAndBrandPreserved
      ? 'Regras de preservação de produto, embalagem e logótipo editável presentes no prompt e no mapa de layout.'
      : 'Faltam instruções explícitas de preservação de produto ou logótipo original.',
  });

  // 4. Anti-vague specificity check
  const bannedPatterns = [
    /\bultra[- ]?realistic\b/i,
    /\bhyper[- ]?realistic\b/i,
    /\bstunning\b/i,
    /\bbeautiful cinematic video\b/i,
    /\bmake it visually stunning\b/i,
  ];
  const promptHits = bannedPatterns.filter((rx) => rx.test(compiledPrompt.promptText));
  const conceptHits = bannedPatterns.filter((rx) => rx.test(creativeDirection.creativeConceptPtMz));
  const antiVaguePassed = promptHits.length === 0 && conceptHits.length === 0;
  checks.push({
    id: 'check_anti_vague_specificity',
    label: 'Especificidade técnica (sem adjectivos vagos)',
    passed: antiVaguePassed,
    details: antiVaguePassed
      ? 'Prompt e conceito usam instruções ópticas, espaciais e materiais concretas.'
      : 'Detectados adjectivos genéricos vagos no prompt ou conceito.',
  });

  // 5. Model adapter compliance & hybrid text safety
  const adapter = getModelAdapter(compiledPrompt.targetAdapterId);
  const modelAdapterCompliant =
    Boolean(compiledPrompt.promptText.trim()) &&
    Boolean(layoutBlueprint.textProductionMode) &&
    adapter.adapterId === compiledPrompt.targetAdapterId;
  checks.push({
    id: 'check_model_adapter_compliance',
    label: 'Conformidade com o adaptador de modelo externo',
    passed: modelAdapterCompliant,
    details: `Adaptador "${adapter.displayName}" (${adapter.frameworkStatus}) com modo de texto seguro "${layoutBlueprint.textProductionMode}".`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const passed = checks.every((c) => c.passed);

  return {
    passed,
    score,
    factualAccuracyPassed,
    zeroUnauthorizedStyleLeakage,
    productAndBrandPreserved,
    modelAdapterCompliant,
    checks,
    modelLimitationsDisclaimerPtMz:
      'A engenharia de prompts orienta rigorosamente o modelo externo, mas não garante fidelidade absoluta de texto ou reprodução idêntica entre gerações. Usa sempre o Mapa de Layout para aplicar o logótipo original e a copy exacta em português.',
  };
}

export async function runPulmaExecutionPipeline(
  input: PulmaPipelineInput,
): Promise<PulmaPipelineResult> {
  const references = input.references ?? [];
  const format: AspectRatioOption = input.format ?? '4:5';
  const specialist = getSpecialistById(input.specialistId);
  const inlineParsed = parseShortcutCommands(input.idea || '');
  const requestedShortcuts = Array.from(
    new Set([...(input.shortcutCommands || []), ...inlineParsed.commands]),
  );

  // Unified internal specialist orchestrator routing
  const orchestration = orchestrateSpecialistCapability({
    specialistId: input.specialistId,
    idea: input.idea,
    references,
    platformId: input.platformId,
    explicitVreMode: input.vreMode,
    explicitOutputStrategy: input.vreOutputStrategy,
    shortcutCommands: requestedShortcuts,
    hasConfirmedProductOrBrand: Boolean(input.confirmedOverrides?.product || input.confirmedOverrides?.brand),
  });
  const isVideoTask = orchestration.isVideoTask;
  const platformId = input.platformId || orchestration.recommendedPlatformId;
  const commSkillPack = loadCommercialAdSkillPack();

  // STEP 1: Receive user materials
  const step1: PipelineStepRecord = {
    stepNumber: 1,
    stepTitle: 'Receber materiais do utilizador',
    summary: `${references.length} ficheiro(s)/activo(s) recebido(s) + texto de intenção (${input.idea.trim().length} caracteres).`,
    status: 'completed',
  };

  // STEP 2 & STEP 3: Analyze factual assets & create verified ASSET PROFILE
  const assetProfile = await extractVerifiedAssetProfile({
    idea: input.idea,
    references,
    referenceUrl: input.referenceUrl,
    confirmedOverrides: input.confirmedOverrides,
    useLiveApi: input.useLiveApi,
  });

  const step2: PipelineStepRecord = {
    stepNumber: 2,
    stepTitle: 'Analisar produto, logótipo, texto e dados comerciais',
    summary: `Classificados ${assetProfile.assets.length} activo(s) (${assetProfile.extractionEngine}); ${assetProfile.assets.filter((a) => a.usageMode === 'source_material').length} como material factual de origem e ${assetProfile.assets.filter((a) => a.usageMode === 'style_reference').length} como referência de estilo explícita.`,
    status: 'completed',
  };

  const step3: PipelineStepRecord = {
    stepNumber: 3,
    stepTitle: 'Criar ASSET PROFILE verificado',
    summary: `Confirmados: produto="${assetProfile.confirmedFacts.product?.value || assetProfile.confirmedFacts.service?.value || 'pendente'}", marca="${assetProfile.confirmedFacts.brandName?.value || '—'}", preços=${assetProfile.confirmedFacts.allPriceItems.length}, contactos=${assetProfile.confirmedFacts.contacts.length}. Inferências isoladas: ${assetProfile.inferredInformation.length}. Em falta: ${assetProfile.missingInformation.length}.`,
    status: 'completed',
  };

  // STEP 4: Load relevant PULMA specialist skills & internal creative references
  const archetype = selectCommercialAdArchetype({
    assetProfile,
    idea: input.idea,
    specialistId: input.specialistId,
  });
  const routedSkillSummary =
    orchestration.routedCapability === 'animation-engineering'
      ? 'ANIMATE.md v2.0 (Animation Engineering)'
      : orchestration.routedCapability === 'visual-reverse-engineering'
        ? 'engenharia-reversa-visual (VRE v2.0)'
        : orchestration.routedCapability === 'creative-shortcuts'
          ? `Atalhos Criativos PULMA (${requestedShortcuts.join(', ')})`
          : `pulma-commercial-ad-design · Arquétipo interno: ${archetype.internalRefCode} (${archetype.namePtMz})`;

  const step4: PipelineStepRecord = {
    stepNumber: 4,
    stepTitle: 'Carregar competências especialistas e referências internas PULMA',
    summary: `Competência encaminhada: ${routedSkillSummary}.`,
    status: 'completed',
  };

  // STEP 5: Develop original creative direction using PULMA internal knowledge.
  // Keep structured creativeDirection deterministic (zero wasted LLM tokens, strict hex isolation)
  // so the single authoritative live Gemini call in Step 7 focuses 100% on compiling the
  // complete VRE-structured, post-ready visual prompt.
  let commercialLiveExecuted = false;
  const creativeDirection: PulmaCreativeDirectionDoc = buildPulmaCreativeDirection({
    assetProfile,
    rawReferences: references,
    archetype,
    idea: input.idea,
    isVideoTask,
  });
  const step5: PipelineStepRecord = {
    stepNumber: 5,
    stepTitle: 'Desenvolver nova direcção criativa com conhecimento PULMA',
    summary: `Origem do estilo: ${creativeDirection.styleSource === 'pulma_internal_knowledge' ? 'Biblioteca interna PULMA (zero herança automática dos materiais de origem)' : 'Referência de estilo explicitamente autorizada pelo utilizador'}.`,
    status: 'completed',
  };

  // STEP 6: Combine verified user info with chosen creative direction (text-safe blueprint when relevant)
  const needsLayout = taskRequiresLayoutBlueprint({
    assetProfile,
    idea: input.idea,
    routedCapability: orchestration.routedCapability,
  });
  const layoutBlueprint = buildTextSafeLayoutBlueprint({
    assetProfile,
    archetype,
    aspectRatio: format,
    idea: input.idea,
    requiresLayoutBlueprint: needsLayout,
  });
  const upgradedFromExistingPrompt = analyzeAndUpgradeExistingPrompt(
    assetProfile.confirmedFacts.existingPromptText,
    assetProfile,
    creativeDirection,
  );
  const step6: PipelineStepRecord = {
    stepNumber: 6,
    stepTitle: 'Combinar dados verificados com a direcção criativa',
    summary: needsLayout
      ? `Mapa de layout text-safe (${layoutBlueprint.textProductionMode}) gerado com copy verificada em português (Moçambique)${upgradedFromExistingPrompt ? ' e upgrade de prompt existente aplicado' : ''}.`
      : `Direcção visual estruturada sem sobreposição promocional desnecessária${upgradedFromExistingPrompt ? ' e upgrade de prompt existente aplicado' : ''}.`,
    status: 'completed',
  };

  // STEP 7: Compile model-specific professional prompt (via consolidated 3-destination registry)
  let compiledPrompt = compilePromptWithModelAdapter({
    adapterId: platformId,
    assetProfile,
    creativeDirection,
    layoutBlueprint,
    upgradedPromptInfo: upgradedFromExistingPrompt,
    userIdea: input.idea,
  });

  // When routed to `commercial-ad-design` with live Gemini enabled (no shortcut/video override),
  // compile a complete, post-ready VRE-structured prompt using both `engenharia-reversa-visual`
  // templates/examples and the matched `pulma-commercial-ad-design` visual reference pattern.
  let commercialPromptSkillFiles: string[] = [];
  if (
    orchestration.routedCapability === 'commercial-ad-design' &&
    !isVideoTask &&
    requestedShortcuts.length === 0 &&
    input.useLiveApi !== false
  ) {
    const liveCompiled = await compileCommercialPostReadyPromptWithLiveSkill({
      adapterId: platformId,
      adapterDisplayName: compiledPrompt.targetAdapterName,
      assetProfile,
      rawReferences: references,
      archetype,
      creativeDirection,
      layoutBlueprint,
      idea: input.idea,
      useLiveApi: input.useLiveApi,
    });
    if (liveCompiled?.promptText) {
      compiledPrompt = {
        ...compiledPrompt,
        promptText: liveCompiled.promptText,
      };
      commercialPromptSkillFiles = liveCompiled.skillFilesLoaded;
      commercialLiveExecuted = true;
    }
  }

  // Advanced Creative Direction Shortcut Packs (8-Step Engine)
  let shortcutDeliverable: ShortcutEngineDeliverable | undefined;
  if (requestedShortcuts.length > 0) {
    const scRun = await runCreativeShortcutEngine({
      idea: input.idea,
      commands: requestedShortcuts,
      creativeIntensity: input.creativeIntensity,
      selectedConceptIndex: input.selectedConceptIndex,
      targetAdapterId: platformId,
      format,
      assetProfile,
      references,
      useLiveApi: input.useLiveApi,
    });
    if (scRun.valid && scRun.deliverable) {
      shortcutDeliverable = scRun.deliverable;
      // Route compiled 8-step prompt into final deliverable while keeping product/logo locks & layoutBlueprint intact
      compiledPrompt = {
        ...compiledPrompt,
        promptText: shortcutDeliverable.compiledPrompt.promptText,
        negativePromptText:
          shortcutDeliverable.compiledPrompt.negativePromptText || compiledPrompt.negativePromptText,
      };
    }
  }

  // VRE Routing Integration (5-Rule Contract):
  // - Rule 1 (ANALYZE), Rule 2 (RECREATE), Rule 3 (ADAPT), Rule 4 (PROMPT_ONLY) -> run runtime VRE engine
  // - Rule 5 (normal source_material uploads) -> strictly skip RECREATE and preserve commercial pipeline
  const vreDecision = resolveVreRoutingDecision({
    specialistId: input.specialistId,
    idea: input.idea,
    references,
    platformId,
    explicitVreMode: input.vreMode,
    explicitOutputStrategy: input.vreOutputStrategy,
    hasConfirmedProductOrBrand: Boolean(
      assetProfile.confirmedFacts.product?.value || assetProfile.confirmedFacts.brandName?.value,
    ),
  });

  let vreDeliverable: VreDeliverable | undefined;
  if (vreDecision.shouldUseVre && vreDecision.mode) {
    const vreRun = await runVisualReverseEngineering({
      projectId: input.projectId,
      projectName: input.projectName,
      instruction: input.idea,
      mode: vreDecision.mode,
      outputStrategy: vreDecision.outputStrategy,
      generationSubMode: vreDecision.generationSubMode,
      targetAdapterId: platformId,
      format,
      references,
      assetProfile,
      useLiveApi: input.useLiveApi,
    });
    if (vreRun.valid && vreRun.deliverable) {
      vreDeliverable = vreRun.deliverable;
      // Deliver the specialist VRE skill prompt directly whenever VRE generated a prompt
      // (RECREATE, PROMPT_ONLY, and ADAPT) while keeping creativeDirection style isolation intact.
      if (
        (vreDecision.mode === 'RECREATE' ||
          vreDecision.mode === 'PROMPT_ONLY' ||
          vreDecision.mode === 'ADAPT') &&
        vreDeliverable.generatorAdaptation?.deliveredPrompt
      ) {
        compiledPrompt = {
          ...compiledPrompt,
          promptText: vreDeliverable.generatorAdaptation.deliveredPrompt,
          negativePromptText:
            vreDeliverable.generatorAdaptation.negativeChannel || compiledPrompt.negativePromptText,
        };
      }
    }
  }

  // For video / animation tasks, run ANIMATE.md v2.0 engineering + video director storyboard
  let videoPatch: Partial<PulmaProject> | undefined;
  let animationDeliverable: AnimationDeliverable | undefined;
  if (isVideoTask) {
    animationDeliverable = await runAnimationEngineer({
      instruction: input.idea,
      targetAdapterId: platformId,
      format,
      durationSec: input.durationSec,
      sceneCount: input.sceneCount,
      references,
      assetProfile,
      useLiveApi: input.useLiveApi,
    });
    if (animationDeliverable.compiledPrompt) {
      compiledPrompt = {
        ...compiledPrompt,
        promptText: animationDeliverable.compiledPrompt,
        negativePromptText: animationDeliverable.negativeConstraints,
      };
    }

    // Deterministic storyboard projection for UI compatibility — prevents duplicate live Gemini
    // calls (`referenceAnalyzer` / `qualityControl`) when `runAnimationEngineer` already owns
    // the single authoritative live Gemini animation execution pass.
    const vdRun = await runPulmaVideoDirector({
      projectId: input.projectId,
      projectName: input.projectName,
      frontendSpecialistId: input.specialistId,
      objective: input.objective,
      intention:
        assetProfile.confirmedFacts.product?.value && !input.idea.includes(assetProfile.confirmedFacts.product.value)
          ? `${input.idea} Produto preservado: ${assetProfile.confirmedFacts.product.value}.`
          : input.idea,
      answers: input.answers,
      references,
      referenceUrl: input.referenceUrl,
      primaryPlatformId: platformId,
      format,
      durationSec: input.durationSec,
      sceneCount: input.sceneCount,
      fallbackThumb: input.fallbackThumb,
      useLiveApi: false,
    });
    if (vdRun.valid && vdRun.deliverable) {
      videoPatch = mapDeliverableToProjectPatch(vdRun.deliverable);
    }
  }

  const step7: PipelineStepRecord = {
    stepNumber: 7,
    stepTitle: 'Compilar prompt específico para o modelo alvo',
    summary: `Prompt compilado para "${compiledPrompt.targetAdapterName}" (${compiledPrompt.frameworkStatus}).`,
    status: 'completed',
  };

  // STEP 8: Run factual and creative quality checks
  const qualityReport = verifyPipelineQuality({
    assetProfile,
    rawReferences: references,
    creativeDirection,
    layoutBlueprint,
    compiledPrompt,
  });
  const step8: PipelineStepRecord = {
    stepNumber: 8,
    stepTitle: 'Executar verificações de qualidade factual e criativa',
    summary: `Pontuação: ${qualityReport.score}/100 (${qualityReport.checks.filter((c) => c.passed).length}/${qualityReport.checks.length} verificações aprovadas).`,
    status: 'completed',
  };

  // STEP 9: Validate and present deliverable for copying/exporting
  const step9: PipelineStepRecord = {
    stepNumber: 9,
    stepTitle: 'Apresentar prompt final e mapa de layout para cópia/exportação',
    summary: `Entregável validado e pronto para exportação (${compiledPrompt.targetAdapterName}, ${format}).`,
    status: 'completed',
  };

  const candidate: PulmaPipelineDeliverable = {
    schemaVersion: '1.0.0',
    pipelineTrace: [step1, step2, step3, step4, step5, step6, step7, step8, step9],
    assetProfile,
    creativeDirection,
    layoutBlueprint,
    compiledPrompt,
    upgradedFromExistingPrompt,
    qualityReport,
  };

  const validated = PulmaPipelineDeliverableSchema.safeParse(candidate);
  if (!validated.success) {
    return {
      valid: false,
      validationErrors: validated.error.issues.map(
        (iss) => `${iss.path.join('.')}: ${iss.message}`,
      ),
    };
  }

  const allLoadedSkills = Array.from(
    new Set([
      ...orchestration.loadedSkillFiles,
      ...(animationDeliverable?.skillFilesLoaded || []),
      ...(vreDeliverable?.skillRuntimeTrace.filesInjected || []),
      ...(orchestration.routedCapability === 'commercial-ad-design' ? commSkillPack.filesLoaded : []),
      ...commercialPromptSkillFiles,
    ]),
  );

  const anyLiveGeminiExecuted =
    assetProfile.extractionEngine === 'gemini_vision_ocr' ||
    commercialLiveExecuted ||
    animationDeliverable?.executionMode === 'gemini_live_multimodal' ||
    vreDeliverable?.executionEngine === 'gemini_multimodal_skill_runtime' ||
    shortcutDeliverable?.executionEngine === 'gemini_live_creative_director';

  const deliverable = validated.data;
  const projectPatch: Partial<PulmaProject> = {
    ...mapPipelineDeliverableToProjectPatch(
      deliverable,
      specialist.workspaceType,
      videoPatch,
      vreDeliverable,
      shortcutDeliverable,
    ),
    ...(animationDeliverable ? { animationDeliverable } : {}),
    platformId: deliverable.compiledPrompt.targetAdapterId,
    routedCapability: orchestration.routedCapability,
    loadedSkillFiles: allLoadedSkills,
    executionMode: anyLiveGeminiExecuted
      ? 'gemini_live_multimodal'
      : 'deterministic_specialist_compiler',
    honestExecutionNoticePtMz:
      assetProfile.uninspectedAssetNames && assetProfile.uninspectedAssetNames.length > 0
        ? `O conteúdo visual de ${assetProfile.uninspectedAssetNames.join(', ')} não foi inspeccionado automaticamente. Adiciona uma breve descrição para melhorar a precisão.`
        : '',
  };

  return {
    valid: true,
    deliverable,
    projectPatch,
  };
}

export function mapPipelineDeliverableToProjectPatch(
  deliverable: PulmaPipelineDeliverable,
  workspaceType: 'video' | 'design' | 'image',
  videoPatch?: Partial<PulmaProject>,
  vreDeliverable?: VreDeliverable,
  shortcutDeliverable?: ShortcutEngineDeliverable,
): Partial<PulmaProject> {
  const { assetProfile, creativeDirection, layoutBlueprint, compiledPrompt, qualityReport } =
    deliverable;
  const cf = assetProfile.confirmedFacts;
  const productLabel = cf.product?.value || cf.service?.value || 'Produto / Serviço';

  const baseVisualDNA = {
    composicao: {
      layout: creativeDirection.archetypeName,
      posicionamentoSujeito: productLabel,
      hierarquiaVisual: creativeDirection.commercialHierarchy,
      espacoNegativo: layoutBlueprint.safeMargins,
      enquadramento: creativeDirection.compositionArchitecture,
    },
    cor: {
      coresDominantes: [
        { hex: creativeDirection.canvasColourSystem.primaryBgHex, nome: 'Base do Canvas PULMA' },
        { hex: creativeDirection.canvasColourSystem.accentHex, nome: 'Acento Focal' },
      ],
      coresSecundarias: [
        { hex: creativeDirection.canvasColourSystem.secondarySurfaceHex, nome: 'Plano Secundário' },
      ],
      contraste: creativeDirection.canvasColourSystem.textContrastRule,
      relacoesCromaticas: creativeDirection.canvasColourSystem.rationalePtMz,
      tratamentoFundo: `Origem: ${creativeDirection.styleSource === 'pulma_internal_knowledge' ? 'Conhecimento Interno PULMA' : 'Referência de Estilo Autorizada'}`,
    },
    tipografia: {
      caracteristicas: creativeDirection.typographySystem.displayStyle,
      hierarquia: creativeDirection.typographySystem.hierarchyRule,
      peso: '700/800 em título, tabular em preços MT.',
      alinhamento: 'Definido pelo Mapa de Layout text-safe.',
      posicionamentoTexto: layoutBlueprint.modeRationalePtMz,
    },
    fotografia: {
      iluminacao: creativeDirection.lightingAndPhotography,
      lente: 'Óptica comercial controlada conforme arquétipo PULMA.',
      perspectiva: 'Ângulo editorial preservando geometria real do produto.',
      profundidadeCampo: 'Nitidez integral no sujeito/embalagem.',
      anguloCamara: 'Conforme direcção de arte seleccionada.',
      textura: cf.visiblePackaging.join(' ') || 'Acabamento físico autêntico.',
    },
    direccaoArte: {
      estiloArtistico: creativeDirection.archetypeName,
      materiais: cf.visiblePackaging.join('; ') || 'Materiais reais do produto de origem.',
      linguagemVisual: creativeDirection.creativeConceptPtMz,
      atmosfera: creativeDirection.styleSource === 'pulma_internal_knowledge' ? 'Definida por biblioteca interna PULMA.' : 'Informada por referência de estilo explícita.',
      esteticaProducao: 'Modo híbrido: arte limpa + tipografia/logótipo editáveis.',
    },
    movimento: {
      estiloAnimacao: workspaceType === 'video' ? 'Sequência controlada multi-plano.' : 'Peça estática com leitura mobile imediata.',
      composicaoQuadro: creativeDirection.compositionArchitecture,
      caracteristicasMovimento: 'Estabilidade de identidade e produto.',
      transicoes: 'Conforme storyboard quando aplicável.',
    },
    principiosOrientadores: [
      ...creativeDirection.productAndLogoPreservationRules,
      layoutBlueprint.editableLogoPreservationRule,
    ],
    approved: false,
    analysisSource:
      assetProfile.extractionEngine === 'gemini_vision_ocr'
        ? ('gemini_vision' as const)
        : ('motor_especialista_local' as const),
  };

  // Multi-adapter prompt variants for image specs so PromptResultsPage displays consistent options
  const imageAdapters = listModelAdapters().filter((a) => a.category === 'image');
  const modelVariants: Record<string, string> = {};
  for (const ad of imageAdapters) {
    modelVariants[ad.adapterId] = compilePromptWithModelAdapter({
      adapterId: ad.adapterId,
      assetProfile,
      creativeDirection,
      layoutBlueprint,
      upgradedPromptInfo: deliverable.upgradedFromExistingPrompt,
    }).promptText;
  }

  const patch: Partial<PulmaProject> = {
    assetProfile,
    pipelineDeliverable: deliverable,
    ...(vreDeliverable ? { vreDeliverable } : {}),
    ...(shortcutDeliverable
      ? {
          activeShortcuts: shortcutDeliverable.activeCommands,
          creativeIntensity: shortcutDeliverable.creativeIntensity,
          shortcutDeliverable,
        }
      : {}),
    visualDNA: videoPatch?.visualDNA ?? baseVisualDNA,
    creativeBrief: shortcutDeliverable
      ? shortcutDeliverable.centralIdeaPtMz
      : creativeDirection.creativeConceptPtMz,
    artDirectionSummary: shortcutDeliverable
      ? `${shortcutDeliverable.activeCommands.join(' ')} (${shortcutDeliverable.creativeIntensity}) — ${shortcutDeliverable.centralIdeaPtMz}`
      : `${creativeDirection.archetypeName} — ${creativeDirection.commercialHierarchy}`,
    productionNotes: [
      `Pipeline 9 etapas concluído (${qualityReport.score}/100 · ${qualityReport.passed ? 'Aprovado' : 'Rever avisos'}).`,
      ...(shortcutDeliverable
        ? [
            `Atalhos Criativos (${shortcutDeliverable.activeCommands.join(' ')} · intensidade ${shortcutDeliverable.creativeIntensity}) — Validação 8 etapas: ${shortcutDeliverable.validation.score}/100.`,
            ...(shortcutDeliverable.compiledPrompt.emulationDisclaimerPtMz
              ? [shortcutDeliverable.compiledPrompt.emulationDisclaimerPtMz]
              : []),
          ]
        : []),
      ...(vreDeliverable
        ? [
            `Engenharia Reversa Visual v${vreDeliverable.skillRuntimeTrace.skillVersion} (${vreDeliverable.mode} · ${vreDeliverable.outputStrategy}) — QA ${vreDeliverable.evaluation.totalScore}/60 · ${vreDeliverable.skillRuntimeTrace.filesInjected.length} ficheiro(s) da skill carregados.`,
          ]
        : []),
      `Origem da direcção de arte: ${creativeDirection.styleSource === 'pulma_internal_knowledge' ? 'Biblioteca Interna PULMA (materiais de origem não contaminaram o estilo).' : 'Referência de estilo explicitamente marcada pelo utilizador.'}`,
      `Modo de texto: ${layoutBlueprint.textProductionMode} — aplica o logótipo e a copy exacta em português através do Mapa de Layout.`,
      qualityReport.modelLimitationsDisclaimerPtMz,
      ...(videoPatch?.productionNotes || []),
    ],
    status: 'em_producao',
  };

  if (videoPatch) {
    if (videoPatch.directorDeliverable) patch.directorDeliverable = videoPatch.directorDeliverable;
    if (videoPatch.storyboard) patch.storyboard = videoPatch.storyboard;
  }

  if (workspaceType === 'design') {
    patch.designBrief = {
      brandIdentity: cf.brandName?.value || (cf.hasOriginalLogo ? 'Marca com logótipo original fornecido' : ''),
      communicationObjective: creativeDirection.creativeConceptPtMz,
      targetAudience: 'Público-alvo comercial em Moçambique (leitura mobile-first).',
      productPositioning: productLabel,
      creativeConcept: creativeDirection.creativeConceptPtMz,
      visualDirection: creativeDirection.compositionArchitecture,
      colorPalette: [
        { hex: creativeDirection.canvasColourSystem.primaryBgHex, role: 'Base do Canvas', usage: 'Fundo principal (PULMA)' },
        { hex: creativeDirection.canvasColourSystem.secondarySurfaceHex, role: 'Superfície', usage: 'Blocos e zonas de leitura' },
        { hex: creativeDirection.canvasColourSystem.accentHex, role: 'Acento', usage: 'CTA e preço em destaque' },
      ],
      typographyDirection: {
        displayFont: creativeDirection.typographySystem.displayStyle,
        bodyFont: creativeDirection.typographySystem.supportingStyle,
        hierarchyRules: creativeDirection.typographySystem.hierarchyRule,
        alignment: 'Conforme Mapa de Layout text-safe.',
      },
      layoutSpecification: {
        gridSystem: creativeDirection.archetypeName,
        margins: layoutBlueprint.safeMargins,
        focalZones: `${layoutBlueprint.zones.headlineZone} | ${layoutBlueprint.zones.heroProductZone}`,
        formatRatio: layoutBlueprint.aspectRatio,
      },
      textContent: {
        headline: layoutBlueprint.exactCopy.headline,
        subheadline: layoutBlueprint.exactCopy.supportingLine,
        bodyCopy: layoutBlueprint.exactCopy.addressOrTerms,
        cta: `${layoutBlueprint.exactCopy.ctaText}${layoutBlueprint.exactCopy.contactLine ? ` · ${layoutBlueprint.exactCopy.contactLine}` : ''}`,
      },
      imageGenerationPrompt: compiledPrompt.promptText,
      designConstraints: [
        ...creativeDirection.productAndLogoPreservationRules,
        layoutBlueprint.editableLogoPreservationRule,
        layoutBlueprint.modeRationalePtMz,
      ],
      productionChecklist: [
        { id: 'ck-1', label: 'Confirmar preservação real do produto e embalagem', checked: qualityReport.productAndBrandPreserved },
        { id: 'ck-2', label: 'Aplicar logótipo original sem regenerar via IA', checked: false },
        { id: 'ck-3', label: 'Inserir preços em MT e contacto exacto no Mapa de Layout', checked: false },
        { id: 'ck-4', label: 'Rever leitura em ecrã móvel (feed 4:5 / story 9:16)', checked: false },
      ],
    };
  } else if (workspaceType === 'image') {
    patch.imagePromptSpec = {
      unchangedElements: [
        'Identidade real do produto',
        ...(cf.hasOriginalLogo ? ['Logótipo original'] : []),
        'Embalagem e rótulo originais',
      ],
      changedElements: ['Cenário comercial PULMA', 'Iluminação de estúdio', 'Composição de anúncio'],
      customUnchanged: creativeDirection.productAndLogoPreservationRules.join(' '),
      customChanged: creativeDirection.archetypeName,
      subjectPreservation: creativeDirection.productAndLogoPreservationRules.join(' '),
      referenceImageRoles: compiledPrompt.assetRoleBindings.join(' | '),
      requiredVisualChanges: creativeDirection.creativeConceptPtMz,
      camera: creativeDirection.lightingAndPhotography,
      composition: creativeDirection.compositionArchitecture,
      lighting: creativeDirection.lightingAndPhotography,
      materials: cf.visiblePackaging.join(' ') || 'Superfícies reais fiéis ao activo de origem.',
      quality: 'Alta definição óptica e zonas limpas para composição editorial.',
      negativeConstraints: compiledPrompt.negativePromptText,
      modelVariants,
    };
  }

  return patch;
}
