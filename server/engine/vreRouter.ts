import {
  normalizeVreMode,
  type VreGenerationSubMode,
  type VreMode,
  type VreOutputStrategy,
} from '../../src/schemas/visualReverseEngineeringSchema';
import type { VisualReferenceItem } from '../../src/types/pulma';

export interface VreRoutingInput {
  specialistId: string;
  idea: string;
  references: VisualReferenceItem[];
  platformId?: string;
  explicitVreMode?: string;
  explicitOutputStrategy?: VreOutputStrategy;
  hasConfirmedProductOrBrand?: boolean;
}

export interface VreRoutingDecision {
  shouldUseVre: boolean;
  mode?: VreMode;
  outputStrategy: VreOutputStrategy;
  generationSubMode: VreGenerationSubMode;
  ruleMatched:
    | 'explicit_override'
    | 'rule_1_analyze'
    | 'rule_2_recreate'
    | 'rule_3_adapt'
    | 'rule_4_prompt_only'
    | 'rule_5_source_material_excluded';
  reasonPtMz: string;
}

const ANALYZE_ONLY_REGEX =
  /\b(apenas an[aá]lise|s[oó] analisar|analisa(?:r)?\s+(?:esta\s+|a\s+)?(?:refer[êe]ncia|imagem|composi[çc][ãa]o|pe[çc]a)|engenharia reversa sem prompt|decompor(?: a)? imagem|analyze only|just analyze)\b/i;

const RECREATE_REGEX =
  /\b(recria(?:r)?|reconstruir(?:\s+fielmente)?|engenharia reversa|faz(?:er)?\s+fiel|descreve(?:r)?\s+em\s+prompt|transforma(?:r)?\s+(?:esta|a)\s+imagem\s+num\s+prompt|quero\s+igual\s+em\s+prompt|reverse\s+engineer|recreate(?:\s+faithfully)?|prompt\s+aut[oó]nomo)\b/i;

const ADAPT_REGEX =
  /\b(adapta(?:r)?\s+(?:o\s+estilo|a\s+linguagem\s+visual|esta\s+composi[çc][ãa]o|este\s+layout)|usa(?:r)?\s+este\s+estilo\s+com|adapt\s+(?:this|the)\s+(?:style|layout|visual))\b/i;

const PROMPT_ONLY_REGEX =
  /\b(prompt[_ ]only|apenas\s+o\s+prompt|s[oó]\s+o\s+prompt|somente\s+o\s+prompt)\b/i;

const IMAGE_EDIT_REGEX =
  /\b(editar\s+(?:a\s+)?imagem|edi[çc][ãa]o\s+(?:de|da)\s+imagem|substitui(?:r)?\s+na\s+foto|edit\s+(?:this|the)\s+image|inpaint|alterar\s+fundo\s+desta\s+foto)\b/i;

export function resolveVreOutputStrategy(params: {
  mode: VreMode;
  idea: string;
  platformId?: string;
  references: VisualReferenceItem[];
  explicitOutputStrategy?: VreOutputStrategy;
}): {
  outputStrategy: VreOutputStrategy;
  generationSubMode: VreGenerationSubMode;
} {
  const { mode, idea, platformId, references, explicitOutputStrategy } = params;
  const wantsEdit = IMAGE_EDIT_REGEX.test(idea);
  const hasAttachments = references.length > 0;
  const isNanoBanana = (platformId || 'nano-banana') === 'nano-banana';

  if (mode === 'PROMPT_ONLY') {
    return {
      outputStrategy: 'autonomous_without_reference',
      generationSubMode: 'autonomous_text_to_image',
    };
  }

  if (explicitOutputStrategy === 'reference_conditioned' && hasAttachments) {
    return {
      outputStrategy: 'reference_conditioned',
      generationSubMode: wantsEdit
        ? 'attached_reference_image_editing'
        : isNanoBanana
          ? 'nano_banana_multimodal_generation'
          : 'attached_reference_image_editing',
    };
  }

  if (explicitOutputStrategy === 'autonomous_without_reference') {
    return {
      outputStrategy: 'autonomous_without_reference',
      generationSubMode: 'autonomous_text_to_image',
    };
  }

  // Explicit image editing request with an attached photo switches to reference_conditioned
  if (wantsEdit && hasAttachments) {
    return {
      outputStrategy: 'reference_conditioned',
      generationSubMode: 'attached_reference_image_editing',
    };
  }

  // ADAPT with style_reference + source product photo on Nano Banana defaults cleanly to multimodal generation
  if (
    mode === 'ADAPT' &&
    isNanoBanana &&
    references.some((r) => r.usageMode === 'style_reference') &&
    references.some((r) => r.usageMode !== 'style_reference')
  ) {
    return {
      outputStrategy: 'reference_conditioned',
      generationSubMode: 'nano_banana_multimodal_generation',
    };
  }

  // Default for RECREATE & ANALYZE is strictly autonomous generation without reference dependency
  return {
    outputStrategy: 'autonomous_without_reference',
    generationSubMode: 'autonomous_text_to_image',
  };
}

/**
 * Implements the explicit 5-rule routing contract for `visual-reverse-engineering`.
 *
 * 1. Explicit request to analyze a visual reference -> ANALYZE
 * 2. Explicit request to reconstruct an existing advertisement -> RECREATE
 * 3. Explicitly designated style_reference + new product/brand/commercial assets -> ADAPT
 * 4. Prompt creation without a visual reference (under VRE or prompt-only request) -> PROMPT_ONLY
 * 5. Normal product/logo/price-list/existing-poster uploaded as source_material -> DO NOT trigger RECREATE
 */
export function resolveVreRoutingDecision(input: VreRoutingInput): VreRoutingDecision {
  const references = input.references ?? [];
  const hasAnyRef = references.length > 0;
  const hasStyleRef = references.some((r) => r.usageMode === 'style_reference');
  const hasSourceRef = references.some((r) => r.usageMode !== 'style_reference');
  const explicitMode = normalizeVreMode(input.explicitVreMode);

  // Explicit caller override
  if (explicitMode) {
    const strat = resolveVreOutputStrategy({
      mode: explicitMode,
      idea: input.idea,
      platformId: input.platformId,
      references,
      explicitOutputStrategy: input.explicitOutputStrategy,
    });
    return {
      shouldUseVre: true,
      mode: explicitMode,
      ...strat,
      ruleMatched: 'explicit_override',
      reasonPtMz: `Modo ${explicitMode} seleccionado explicitamente pelo utilizador/sistema.`,
    };
  }

  // Rule 1: Explicit request to analyze a visual reference -> ANALYZE
  if (ANALYZE_ONLY_REGEX.test(input.idea)) {
    const strat = resolveVreOutputStrategy({
      mode: 'ANALYZE',
      idea: input.idea,
      platformId: input.platformId,
      references,
      explicitOutputStrategy: input.explicitOutputStrategy,
    });
    return {
      shouldUseVre: true,
      mode: 'ANALYZE',
      ...strat,
      ruleMatched: 'rule_1_analyze',
      reasonPtMz: 'Pedido explícito de análise visual sem geração de prompt.',
    };
  }

  // Rule 3: Explicitly designated style_reference combined with new product/brand/commercial assets -> ADAPT
  if (
    hasStyleRef &&
    (hasSourceRef || input.hasConfirmedProductOrBrand || input.idea.trim().length > 0)
  ) {
    const strat = resolveVreOutputStrategy({
      mode: 'ADAPT',
      idea: input.idea,
      platformId: input.platformId,
      references,
      explicitOutputStrategy: input.explicitOutputStrategy,
    });
    return {
      shouldUseVre: true,
      mode: 'ADAPT',
      ...strat,
      ruleMatched: 'rule_3_adapt',
      reasonPtMz:
        'Referência de estilo explicitamente autorizada combinada com novo produto, marca ou briefing comercial.',
    };
  }

  if (hasAnyRef && ADAPT_REGEX.test(input.idea)) {
    const strat = resolveVreOutputStrategy({
      mode: 'ADAPT',
      idea: input.idea,
      platformId: input.platformId,
      references,
      explicitOutputStrategy: input.explicitOutputStrategy,
    });
    return {
      shouldUseVre: true,
      mode: 'ADAPT',
      ...strat,
      ruleMatched: 'rule_3_adapt',
      reasonPtMz: 'Pedido explícito para adaptar a linguagem visual de uma referência a novo conteúdo.',
    };
  }

  // Rule 4: Prompt creation without a visual reference -> PROMPT_ONLY
  // Must evaluate BEFORE Rule 2 so "prompt autónomo" with zero images routes to PROMPT_ONLY.
  if (
    !hasAnyRef &&
    (input.specialistId === 'visual-reverse-engineering' || PROMPT_ONLY_REGEX.test(input.idea) || RECREATE_REGEX.test(input.idea))
  ) {
    const strat = resolveVreOutputStrategy({
      mode: 'PROMPT_ONLY',
      idea: input.idea,
      platformId: input.platformId,
      references,
      explicitOutputStrategy: input.explicitOutputStrategy,
    });
    return {
      shouldUseVre: true,
      mode: 'PROMPT_ONLY',
      ...strat,
      ruleMatched: 'rule_4_prompt_only',
      reasonPtMz: 'Criação de prompt autónomo sem referência visual anexada.',
    };
  }

  // Rule 2: Explicit request to reconstruct an existing advertisement -> RECREATE,
  // OR an image-only submission with completely empty text & no commercial OCR/description
  // (dropping an image alone means the user wants the visual-reverse-engineering skill applied to it).
  const isImageOnlyWithoutCommercialText =
    hasAnyRef &&
    !input.idea.trim() &&
    references.every(
      (r) =>
        (r.mediaKind === 'image' || /\.(png|jpe?g|webp|gif|avif|heic|heif)$/i.test(r.name)) &&
        !r.ocrTextHint?.trim() &&
        !r.description?.trim(),
    );
  if (
    hasAnyRef &&
    (RECREATE_REGEX.test(input.idea) ||
      input.specialistId === 'visual-reverse-engineering' ||
      isImageOnlyWithoutCommercialText)
  ) {
    const strat = resolveVreOutputStrategy({
      mode: 'RECREATE',
      idea: input.idea,
      platformId: input.platformId,
      references,
      explicitOutputStrategy: input.explicitOutputStrategy,
    });
    return {
      shouldUseVre: true,
      mode: 'RECREATE',
      ...strat,
      ruleMatched: 'rule_2_recreate',
      reasonPtMz: isImageOnlyWithoutCommercialText
        ? 'Imagem enviada sem texto comercial — encaminhada para a skill Engenharia Reversa Visual (RECREATE).'
        : 'Pedido explícito de reconstrução fiel (engenharia reversa visual).',
    };
  }

  // Rule 5: Normal source_material uploads MUST NOT automatically trigger RECREATE
  return {
    shouldUseVre: false,
    outputStrategy: 'autonomous_without_reference',
    generationSubMode: 'autonomous_text_to_image',
    ruleMatched: 'rule_5_source_material_excluded',
    reasonPtMz:
      'Activos carregados como material de origem factual (source_material) sem pedido explícito de engenharia reversa — encaminhado para o pipeline comercial padrão PULMA.',
  };
}
