import {
  VerifiedAssetProfileSchema,
  type AssetClassificationCategory,
  type AssetUsageMode,
  type ClassifiedAssetItem,
  type ConfirmedFactField,
  type InferredFactItem,
  type MissingFactItem,
  type VerifiedAssetProfile,
} from '../../src/schemas/assetIntelligenceSchema';
import type { VisualReferenceItem } from '../../src/types/pulma';
import {
  collectMediaPartsFromReferences,
  getGeminiRuntimeStatus,
  invokeGeminiStructured,
  throwIfLiveGeminiFailed,
} from './geminiRuntime';

export interface AssetExtractionInput {
  idea: string;
  references: VisualReferenceItem[];
  referenceUrl?: string;
  confirmedOverrides?: Partial<{
    product: string;
    brand: string;
    price: string;
    contact: string;
    promotionalInfo: string;
  }>;
  useLiveApi?: boolean;
}

const PROMPT_MARKER_REGEX =
  /(prompt existente:|melhorar prompt:|improve prompt:|ultra[- ]?realistic|hyper[- ]?realistic|photorealistic|\b8k\b|\b4k\b|--ar\s+\d+:\d+|--v\s+\d+|create a\s+(?:stunning|beautiful|poster|ad|advertisement)|generate an image of|cinematic shot of)/i;

const PRICE_REGEX =
  /\b\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?\s*(?:MT|MZN|Meticais)\b/gi;

const LABELED_PRICE_ITEM_REGEX =
  /([A-Za-zÀ-ÖØ-öø-ÿ0-9][A-Za-zÀ-ÖØ-öø-ÿ0-9\s/()x-]{1,42}?\s*:\s*\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?\s*(?:MT|MZN|Meticais))/gi;

const PHONE_REGEX =
  /(?:\+?258[\s.-]?)?8[2-7][\s.-]?\d{3}[\s.-]?\d{3,4}\b/g;

const PROMO_CUES_REGEX =
  /\b(promo[çc][ãa]o|super\s+promo|oferta|desconto|por\s+apenas|s[óo]\s+hoje|agora|combo|menu\s+especial|liquida[çc][ãa]o|\d+\s*%\s*(?:off|desconto))\b/i;

const ADDRESS_LINE_REGEX =
  /(?:morada|endere[çc]o|localiza[çc][ãa]o)?\s*:?\s*((?:Av\.|Avenida|Rua|Bairro|Mercado|Shopping)\s+[^|\n;,]{4,70})/gi;

const BRAND_LABEL_REGEX =
  /(?:marca|brand|restaurante|loja|empresa|padaria|caf[eé]taria)\s*[:\-]\s*([^|\n;,]{2,50})/i;

const PRODUCT_LABEL_REGEX =
  /(?:produto|prato|servi[çc]o|artigo)\s*[:\-]\s*([^|\n;,]{2,70})/i;

function dedupeStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = raw.trim();
    const key = cleaned.toLowerCase();
    if (cleaned && !seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function normalizeUsageMode(ref: VisualReferenceItem): AssetUsageMode {
  return ref.usageMode === 'style_reference' ? 'style_reference' : 'source_material';
}

function extractLines(text: string): string[] {
  return text
    .split(/[\n|]+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 2);
}

function detectContacts(text: string): string[] {
  const hits: string[] = [];
  const matches = text.match(PHONE_REGEX);
  if (matches) {
    for (const m of matches) {
      hits.push(m.replace(/\s+/g, ' ').trim());
    }
  }
  const labelMatch = text.match(/(?:whatsapp|contacto|tel(?:efone)?)\s*[:\-]\s*([^\n|;,]{7,28})/gi);
  if (labelMatch) {
    for (const lm of labelMatch) {
      const val = lm.replace(/^(?:whatsapp|contacto|tel(?:efone)?)\s*[:\-]\s*/i, '').trim();
      if (val && /\d{6,}/.test(val)) hits.push(val);
    }
  }
  return dedupeStrings(hits);
}

function detectAddresses(text: string): string[] {
  const hits: string[] = [];
  let match: RegExpExecArray | null;
  const rx = new RegExp(ADDRESS_LINE_REGEX.source, 'gi');
  while ((match = rx.exec(text)) !== null) {
    const candidate = (match[1] || '').trim();
    if (candidate.length >= 6) {
      hits.push(candidate);
    }
  }
  return dedupeStrings(hits);
}

function detectPrices(text: string): {
  regular: string[];
  promotional: string[];
  allItems: string[];
} {
  const allItems: string[] = [];
  const regular: string[] = [];
  const promotional: string[] = [];

  const labeledMatches = text.match(LABELED_PRICE_ITEM_REGEX);
  if (labeledMatches) {
    for (const m of labeledMatches) {
      allItems.push(m.trim());
    }
  }

  const lines = extractLines(text);
  for (const line of lines) {
    const linePrices = line.match(PRICE_REGEX);
    if (!linePrices) continue;
    for (const p of linePrices) {
      const cleanP = p.replace(/\s+/g, ' ').trim();
      const hasPromoContext = PROMO_CUES_REGEX.test(line);
      const isItemLine = /[:\-]\s*\d/.test(line) && labeledMatches && labeledMatches.length >= 2;
      if (hasPromoContext) {
        promotional.push(cleanP);
      } else {
        regular.push(cleanP);
      }
      if (!isItemLine) {
        allItems.push(cleanP);
      }
    }
  }

  return {
    regular: dedupeStrings(regular),
    promotional: dedupeStrings(promotional),
    allItems: dedupeStrings(allItems),
  };
}

function detectExistingPrompt(idea: string, references: VisualReferenceItem[]): string | undefined {
  const trimmed = idea.trim();
  if (PROMPT_MARKER_REGEX.test(trimmed)) {
    return trimmed;
  }
  for (const ref of references) {
    const hint = (ref.ocrTextHint || '').trim();
    if (hint && (/\.(txt|md|prompt)$/i.test(ref.name) || PROMPT_MARKER_REGEX.test(hint))) {
      return hint;
    }
  }
  return undefined;
}

function extractSubjectFromExistingPrompt(rawPrompt: string): string | undefined {
  const clean = rawPrompt
    .replace(/^(?:prompt existente|melhorar prompt|improve prompt)\s*:\s*/i, '')
    .trim();

  const forMatch = clean.match(
    /(?:advertisement|poster|campaign|photo(?:graph)?|video|commercial|image)\s+(?:for|of|featuring)\s+(?:a\s+|an\s+|the\s+|um\s+|uma\s+)?([^,.|\n;]+?)(?:\s+with|\s+on|\s+in|\s+using|\s+--|[,.|\n;]|$)/i,
  );
  if (forMatch && forMatch[1]) {
    const subj = forMatch[1]
      .replace(/\b(stunning|beautiful|ultra[- ]?realistic|hyper[- ]?realistic|photorealistic|professional|cinematic|8k|4k|high quality|amazing)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (subj.length >= 3) return subj;
  }
  const paraMatch = clean.match(/\b(?:para|de|sobre)\s+([^,.|\n;]{3,65})/i);
  if (paraMatch && paraMatch[1]) {
    return paraMatch[1].trim();
  }
  return undefined;
}

function classifySingleAssetDeterministic(
  ref: VisualReferenceItem,
  prices: { regular: string[]; promotional: string[]; allItems: string[] },
  contacts: string[],
  marketingLines: string[],
): { category: AssetClassificationCategory; confidence: number } {
  const validCategories: AssetClassificationCategory[] = [
    'PRODUCT_IMAGE',
    'SERVICE_IMAGE',
    'BRAND_LOGO',
    'EXISTING_ADVERTISEMENT',
    'PRICE_LIST',
    'BUSINESS_DOCUMENT',
    'PRODUCT_CATALOG',
    'CONTACT_INFORMATION',
    'OTHER_SUPPORTING_ASSET',
  ];
  if (ref.detectedCategory && validCategories.includes(ref.detectedCategory)) {
    return { category: ref.detectedCategory, confidence: 0.96 };
  }

  const hay = `${ref.name} ${ref.description || ''} ${ref.ocrTextHint || ''}`.toLowerCase();

  // Brand logo detection
  if (/\b(logo|log[oó]tipo|emblema|brand[_ -]?mark|marca[_ -]?oficial)\b/i.test(hay) || /\.svg$/i.test(ref.name)) {
    return { category: 'BRAND_LOGO', confidence: 0.93 };
  }

  // Price list / menu (explicit keywords or 2+ labeled price items)
  if (
    /\b(tabela(?:[_ -]de)?[_ -]?pre[çc]os?|lista(?:[_ -]de)?[_ -]?pre[çc]os?|pre[çc][aá]rio|card[aá]pio|menu)\b/i.test(hay) ||
    prices.allItems.length >= 2
  ) {
    return { category: 'PRICE_LIST', confidence: 0.91 };
  }

  // Product catalog
  if (/\b(cat[aá]logo|catalog|colec[çc][aã]o|gama|brochura)\b/i.test(hay)) {
    return { category: 'PRODUCT_CATALOG', confidence: 0.88 };
  }

  // Contact sheet / business card
  if (
    /\b(cart[aã]o[_ -]?de[_ -]?visita|contact[_ -]?card|dados[_ -]?de[_ -]?contacto|whatsapp[_ -]?card)\b/i.test(hay) ||
    (contacts.length > 0 && prices.allItems.length === 0 && !/cartaz|poster|flyer|an[uú]ncio|promo/i.test(hay) && marketingLines.length <= 1)
  ) {
    return { category: 'CONTACT_INFORMATION', confidence: 0.84 };
  }

  // Finished existing advertisement / poster
  const hasPosterKeyword = /\b(poster|cartaz|flyer|panfleto|an[uú]ncio|banner|arte[_ -]?antiga|promo(?:cional)?)\b/i.test(hay);
  const hasAdCombo = (prices.regular.length > 0 || prices.promotional.length > 0) && (contacts.length > 0 || PROMO_CUES_REGEX.test(hay));
  if (hasPosterKeyword || hasAdCombo) {
    return { category: 'EXISTING_ADVERTISEMENT', confidence: hasPosterKeyword ? 0.92 : 0.88 };
  }

  // Business document
  if (/\b(documento|ficha[_ -]?t[eé]cnica|contrato|briefing|apresenta[çc][aã]o)\b/i.test(hay) || /\.(pdf|docx?|txt|md)$/i.test(ref.name)) {
    return { category: 'BUSINESS_DOCUMENT', confidence: 0.85 };
  }

  // Service image
  if (/\b(servi[çc]o|atendimento|consultoria|entrega|manuten[çc][aã]o|oficina|sal[aã]o|cl[ií]nica|limpeza|transporte)\b/i.test(hay)) {
    return { category: 'SERVICE_IMAGE', confidence: 0.83 };
  }

  // Product photo — require product/packaging cues, explicit Sujeito/Produto role,
  // or a non-synthetic descriptive asset rather than defaulting every generic pasted image to PRODUCT_IMAGE.
  const hasProductCue =
    /\b(produto|garrafa|frasco|prato|comida|sumo|embalagem|packshot|caixa|sapato|sapatilha|t[eé]nis|frango|pizza|hamb[uú]rguer|caf[eé]|piripiri|perfume|creme|vestido|roupa|telem[oó]vel|rel[oó]gio|bolsa|mochila)\b/i.test(
      hay,
    );
  const hasDescriptiveText = Boolean(ref.description?.trim() || ref.ocrTextHint?.trim());
  const isSyntheticUploadName = isSyntheticAssetFilename(ref.name);
  if (
    ref.role === 'Sujeito / Produto' ||
    hasProductCue ||
    (ref.role === 'product_reference' && hasDescriptiveText && !isSyntheticUploadName)
  ) {
    return { category: 'PRODUCT_IMAGE', confidence: hasProductCue ? 0.89 : 0.8 };
  }

  return { category: 'OTHER_SUPPORTING_ASSET', confidence: 0.65 };
}

function cleanProductFromText(text: string): string | undefined {
  const labeled = text.match(PRODUCT_LABEL_REGEX);
  if (labeled && labeled[1]) {
    return labeled[1].trim();
  }
  const lines = extractLines(text);
  for (const line of lines) {
    if (PHONE_REGEX.test(line)) continue;
    if (PRICE_REGEX.test(line) && line.split(/\s+/).length <= 3) continue;
    const stripped = line
      .replace(PROMO_CUES_REGEX, '')
      .replace(PRICE_REGEX, '')
      .replace(PHONE_REGEX, '')
      .replace(/(?:encomendas?|whatsapp|contacto|tel(?:efone)?)\s*[:\-]?/gi, '')
      .replace(/[-–—|•]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (stripped.length >= 4 && stripped.length <= 75) {
      return stripped;
    }
  }
  return undefined;
}

function isSyntheticAssetFilename(fileName: string): boolean {
  const stem = fileName.replace(/\.[a-zA-Z0-9]+$/, '').trim();
  if (!stem) return true;
  if (
    /^(?:imagem[-_ ]?colada|video[-_ ]?colado|material[-_ ]?carregado|image|photo|foto|video|blob|capture|screenshot|captura|whatsapp[-_ ]?image|img|dsc|pxl|mvimg|dcim|bk\d+)[-_ \d]*[a-f0-9]*$/i.test(
      stem,
    )
  ) {
    return true;
  }
  if (/^[a-z]{1,3}\d{4,}(?:[_-][a-z0-9]+)?$/i.test(stem)) {
    return true;
  }
  if (/^[\d_-]+$/.test(stem)) {
    return true;
  }
  return false;
}

function inferBrandHintFromFilename(fileName: string): string | undefined {
  if (isSyntheticAssetFilename(fileName)) return undefined;
  const stem = fileName
    .replace(/\.[a-zA-Z0-9]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(
      /\b(logo|logotipo|img|foto|photo|imagem|colada|colado|video|screenshot|captura|whatsapp|final|v\d+|rascunho|talvez|maputo|cartaz|poster|produto|packshot|tabela|precos|antigo|novo|edit|export|\d{3,})\b/gi,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();
  if (stem.length >= 3 && stem.length <= 35 && /[a-zA-ZÀ-ÿ]{3,}/.test(stem)) {
    return stem
      .split(' ')
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
      .join(' ');
  }
  return undefined;
}

function inferLocationHintFromFilename(fileName: string): string | undefined {
  const m = fileName.match(/(?:^|[^a-zA-ZÀ-ÿ])(maputo|matola|beira|nampula|pemba|quelimane|tete|inhambane|xai[-_]?xai)(?:$|[^a-zA-ZÀ-ÿ])/i);
  if (!m) return undefined;
  const raw = m[1].replace(/[_-]/g, '-');
  return raw[0].toUpperCase() + raw.slice(1).toLowerCase();
}

function inferPackagingTraitsFromAsset(ref: VisualReferenceItem, category: AssetClassificationCategory): string[] {
  if (category !== 'PRODUCT_IMAGE' && category !== 'EXISTING_ADVERTISEMENT' && category !== 'PRODUCT_CATALOG') {
    return [];
  }
  const traits: string[] = [];
  const hay = `${ref.name} ${ref.description || ''} ${ref.ocrTextHint || ''}`.toLowerCase();
  if (/garrafa|bottle|vidro|glass/.test(hay)) traits.push('Recipiente tipo garrafa — preservar silhueta, gargalo e tampa originais.');
  if (/lata|can/.test(hay)) traits.push('Embalagem metálica tipo lata — preservar proporções e rótulo cilíndrico.');
  if (/caixa|box|pacote|saqueta/.test(hay)) traits.push('Embalagem estruturada — preservar arestas, selos e grafismo impresso.');
  if (/prato|comida|frango|refei[çc][aã]o|pizza|hamb[uú]rguer|batata/.test(hay)) traits.push('Alimento real fotografado — preservar textura, guarnição, ponto de cozedura e empratamento original.');
  if (/r[oó]tulo|label|etiqueta/.test(hay)) traits.push('Rótulo visível — preservar tipografia, cores e posicionamento exacto da etiqueta.');
  const hasExplicitEvidence = Boolean(ref.description?.trim() || ref.ocrTextHint?.trim());
  if (traits.length === 0 && hasExplicitEvidence) {
    traits.push('Preservar geometria, forma, cores próprias do produto, proporções e detalhes distintivos do activo de origem.');
  }
  return traits;
}

async function tryGeminiAssetExtraction(input: AssetExtractionInput): Promise<VerifiedAssetProfile | null> {
  const runtime = getGeminiRuntimeStatus();
  if (!runtime.configured || input.useLiveApi === false) return null;

  const { mediaParts, unattachedBinaryAssetNames } = collectMediaPartsFromReferences(input.references);
  if (mediaParts.length === 0) return null;

  const systemInstruction = [
    'És o Motor de Inteligência de Activos (OCR & Visão Factual) da PULMA AI.',
    'REGRA ARQUITECTURAL CRÍTICA:',
    '- Todos os anexos com usageMode="source_material" são MATERIAL DE ORIGEM FACTUAL.',
    '- Extrai APENAS: categoria do activo, texto OCR visível, produto/serviço, marca explícita, preços (MT/MZN), preços promocionais, contactos/WhatsApp, moradas, copy comercial e características físicas de embalagem.',
    '- NUNCA extraías estilo artístico, cores de fundo, layout de cartaz ou tipografia de activos com usageMode="source_material". Nesses casos `extractedStylePrinciples` DEVE ser [].',
    '- Só preenche `extractedStylePrinciples` se usageMode="style_reference".',
    '- Separa estritamente CONFIRMED FACTS (explicitamente visíveis), INFERRED INFORMATION (hipóteses nunca promovidas a facto) e MISSING INFORMATION.',
    '- NUNCA inventes preços, telefones, moradas ou nomes de marca.',
    'Responde EXCLUSIVAMENTE em JSON válido correspondendo ao esquema VerifiedAssetProfile.',
  ].join('\n');

  const userPrompt = [
    `Intenção / texto do utilizador: ${input.idea}`,
    input.referenceUrl ? `URL de apoio: ${input.referenceUrl}` : '',
    `Anexos:\n${input.references.map((r, i) => `${i + 1}. id=${r.id} file=${r.name} mediaKind=${r.mediaKind || 'image'} usageMode=${normalizeUsageMode(r)} desc=${r.description || ''} ocrHint=${r.ocrTextHint || ''}`).join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const result = await invokeGeminiStructured({
    systemInstruction,
    userPrompt,
    mediaParts: mediaParts.slice(0, 6),
    schema: VerifiedAssetProfileSchema,
    postProcessJson: (parsedJson) => {
      // Enforce architectural guardrail even on live LLM output:
      const defaultAssetId = input.references[0]?.id || 'user-text';
      const assetsRaw = Array.isArray(parsedJson.assets) ? parsedJson.assets : [];
      const safeAssets = assetsRaw.map((a, idx) => {
        const item = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
        const matchRef =
          input.references.find((r) => r.id === item.assetId || r.name === item.fileName) ||
          input.references[idx];
        const usageMode: AssetUsageMode = matchRef ? normalizeUsageMode(matchRef) : 'source_material';
        const allowed = usageMode === 'style_reference';
        const strArr = (v: unknown): string[] =>
          Array.isArray(v) ? v.map((x) => String(x || '').trim()).filter(Boolean) : [];
        return {
          ...item,
          assetId: String(item.assetId || matchRef?.id || `asset-${idx + 1}`),
          fileName: String(item.fileName || matchRef?.name || `asset-${idx + 1}`),
          usageMode,
          styleExtractionAllowed: allowed,
          extractedOcrText: strArr(item.extractedOcrText),
          detectedPrices: strArr(item.detectedPrices),
          detectedPromotionalPrices: strArr(item.detectedPromotionalPrices),
          detectedContacts: strArr(item.detectedContacts),
          detectedAddresses: strArr(item.detectedAddresses),
          detectedMarketingCopy: strArr(item.detectedMarketingCopy),
          detectedPackagingTraits: strArr(item.detectedPackagingTraits),
          extractedStylePrinciples: allowed ? strArr(item.extractedStylePrinciples) : [],
        };
      });

      const sanitizeFactField = (raw: unknown) => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
        const f = raw as Record<string, unknown>;
        const value = String(f.value || '').trim();
        if (!value) return undefined;
        const confidenceNum = Number(f.confidence);
        return {
          value,
          confidence: Number.isFinite(confidenceNum) ? Math.max(0, Math.min(1, confidenceNum)) : 0.85,
          sourceAssetId: String(f.sourceAssetId || defaultAssetId).trim() || defaultAssetId,
          evidence: String(f.evidence || 'Observado no anexo visual inspeccionado.').trim(),
        };
      };

      const sanitizeFactList = (raw: unknown) =>
        Array.isArray(raw)
          ? raw.map(sanitizeFactField).filter((x): x is NonNullable<typeof x> => Boolean(x))
          : [];

      const cfRaw =
        parsedJson.confirmedFacts &&
        typeof parsedJson.confirmedFacts === 'object' &&
        !Array.isArray(parsedJson.confirmedFacts)
          ? (parsedJson.confirmedFacts as Record<string, unknown>)
          : {};

      const strArr = (v: unknown): string[] =>
        Array.isArray(v) ? v.map((x) => String(x || '').trim()).filter(Boolean) : [];

      const safeConfirmedFacts = {
        product: sanitizeFactField(cfRaw.product),
        service: sanitizeFactField(cfRaw.service),
        brandName: sanitizeFactField(cfRaw.brandName),
        hasOriginalLogo: Boolean(cfRaw.hasOriginalLogo),
        logoAssetId: typeof cfRaw.logoAssetId === 'string' && cfRaw.logoAssetId.trim() ? cfRaw.logoAssetId.trim() : undefined,
        regularPrice: sanitizeFactField(cfRaw.regularPrice),
        promotionalPrice: sanitizeFactField(cfRaw.promotionalPrice),
        allPriceItems: sanitizeFactList(cfRaw.allPriceItems),
        contacts: sanitizeFactList(cfRaw.contacts),
        addresses: sanitizeFactList(cfRaw.addresses),
        marketingCopy: sanitizeFactList(cfRaw.marketingCopy),
        productCharacteristics: strArr(cfRaw.productCharacteristics),
        visiblePackaging: strArr(cfRaw.visiblePackaging),
        existingPromptText:
          typeof cfRaw.existingPromptText === 'string' && cfRaw.existingPromptText.trim()
            ? cfRaw.existingPromptText.trim()
            : undefined,
      };

      const safeInferred = Array.isArray(parsedJson.inferredInformation)
        ? parsedJson.inferredInformation
            .filter((x) => x && typeof x === 'object' && !Array.isArray(x))
            .map((x) => {
              const item = x as Record<string, unknown>;
              const field = String(item.field || '').trim();
              const possibleValue = String(item.possibleValue || '').trim();
              if (!field || !possibleValue) return null;
              const conf = Number(item.confidence);
              return {
                field,
                possibleValue,
                confidence: Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : 0.6,
                rationale: String(item.rationale || 'Inferência visual observada.').trim(),
                sourceAssetId:
                  typeof item.sourceAssetId === 'string' && item.sourceAssetId.trim()
                    ? item.sourceAssetId.trim()
                    : undefined,
              };
            })
            .filter(Boolean)
        : [];

      const safeMissing = Array.isArray(parsedJson.missingInformation)
        ? parsedJson.missingInformation
            .filter((x) => x && typeof x === 'object' && !Array.isArray(x))
            .map((x) => {
              const item = x as Record<string, unknown>;
              const field = String(item.field || '').trim();
              const placeholderToken = String(item.placeholderToken || '').trim();
              if (!field || !placeholderToken) return null;
              return {
                field,
                importance: item.importance === 'essential' ? 'essential' : 'optional',
                placeholderToken,
                shortQuestionPtMz:
                  typeof item.shortQuestionPtMz === 'string' && item.shortQuestionPtMz.trim()
                    ? item.shortQuestionPtMz.trim()
                    : undefined,
              };
            })
            .filter(Boolean)
        : [];

      const compactRaw =
        parsedJson.compactConfirmation &&
        typeof parsedJson.compactConfirmation === 'object' &&
        !Array.isArray(parsedJson.compactConfirmation)
          ? (parsedJson.compactConfirmation as Record<string, unknown>)
          : {};

      return {
        ...parsedJson,
        profileId: `asset-prof-${Date.now()}`,
        generatedAt: new Date().toISOString(),
        extractionEngine: 'gemini_vision_ocr',
        providerStatus: 'gemini_multimodal',
        uninspectedAssetNames: unattachedBinaryAssetNames,
        assets: safeAssets,
        confirmedFacts: safeConfirmedFacts,
        inferredInformation: safeInferred,
        missingInformation: safeMissing,
        compactConfirmation: {
          product: String(compactRaw.product ?? safeConfirmedFacts.product?.value ?? ''),
          brand: String(compactRaw.brand ?? safeConfirmedFacts.brandName?.value ?? ''),
          price: String(
            compactRaw.price ??
              safeConfirmedFacts.promotionalPrice?.value ??
              safeConfirmedFacts.regularPrice?.value ??
              '',
          ),
          contact: String(compactRaw.contact ?? safeConfirmedFacts.contacts[0]?.value ?? ''),
          promotionalInfo: String(compactRaw.promotionalInfo ?? ''),
        },
        essentialQuestionPtMz:
          typeof parsedJson.essentialQuestionPtMz === 'string' && parsedJson.essentialQuestionPtMz.trim()
            ? parsedJson.essentialQuestionPtMz.trim()
            : null,
      };
    },
  });

  if (!result.ok) {
    throwIfLiveGeminiFailed(result);
  }

  return result.data;
}

export async function extractVerifiedAssetProfile(
  input: AssetExtractionInput,
): Promise<VerifiedAssetProfile> {
  const live = await tryGeminiAssetExtraction(input);
  if (live) {
    return applyConfirmedOverrides(live, input.confirmedOverrides);
  }

  const assets: ClassifiedAssetItem[] = [];
  const inferredInformation: InferredFactItem[] = [];
  const allPriceItems: ConfirmedFactField[] = [];
  const contacts: ConfirmedFactField[] = [];
  const addresses: ConfirmedFactField[] = [];
  const marketingCopy: ConfirmedFactField[] = [];
  const productCharacteristics: string[] = [];
  const visiblePackaging: string[] = [];

  let confirmedProduct: ConfirmedFactField | undefined;
  let confirmedService: ConfirmedFactField | undefined;
  let confirmedBrand: ConfirmedFactField | undefined;
  let confirmedRegularPrice: ConfirmedFactField | undefined;
  let confirmedPromotionalPrice: ConfirmedFactField | undefined;
  let hasOriginalLogo = false;
  let logoAssetId: string | undefined;

  const existingPromptText = detectExistingPrompt(input.idea, input.references);

  // 1. Analyze each uploaded asset strictly respecting usageMode
  for (const ref of input.references) {
    const usageMode = normalizeUsageMode(ref);
    const styleExtractionAllowed = usageMode === 'style_reference';
    const textBlob = [ref.ocrTextHint || '', ref.description || ''].filter(Boolean).join('\n');
    const ocrLines = extractLines(textBlob);

    const priceRes = detectPrices(textBlob);
    const assetContacts = detectContacts(textBlob);
    const assetAddresses = detectAddresses(textBlob);
    const marketingLines = ocrLines.filter(
      (line) => PROMO_CUES_REGEX.test(line) || /encomendas?|pe[çc]a j[aá]|aproveita|oferta|whatsapp/i.test(line),
    );

    const { category, confidence } = classifySingleAssetDeterministic(
      ref,
      priceRes,
      assetContacts,
      marketingLines,
    );

    const packagingTraits = inferPackagingTraitsFromAsset(ref, category);
    const productOrServiceText =
      category === 'BRAND_LOGO' || category === 'PRICE_LIST' || category === 'CONTACT_INFORMATION'
        ? undefined
        : cleanProductFromText(ref.ocrTextHint || ref.description || '');

    const brandMatch = textBlob.match(BRAND_LABEL_REGEX);
    const detectedBrand =
      brandMatch && brandMatch[1]
        ? brandMatch[1].trim()
        : category === 'BRAND_LOGO' && ref.description?.trim()
          ? ref.description.trim()
          : undefined;

    // Style extraction gate — MUST remain empty for all source_material assets
    const extractedStylePrinciples: string[] = styleExtractionAllowed
      ? dedupeStrings([
          ref.extractedColors.length > 0
            ? `Paleta autorizada da referência de estilo: ${ref.extractedColors.slice(0, 4).join(', ')}`
            : '',
          ref.contrastLabel ? `Contraste de estilo autorizado: ${ref.contrastLabel}` : '',
          ref.aspectLabel ? `Proporção espacial observada: ${ref.aspectLabel}` : '',
          ref.description?.trim()
            ? `Linguagem visual autorizada pelo utilizador: ${ref.description.trim()}`
            : 'Princípios de luz e atmosfera extraídos exclusivamente desta referência de estilo.',
        ])
      : [];

    assets.push({
      assetId: ref.id,
      fileName: ref.name,
      category,
      classificationConfidence: confidence,
      usageMode,
      styleExtractionAllowed,
      extractedOcrText: ocrLines,
      detectedProductOrService: productOrServiceText,
      detectedBrand,
      detectedPrices: priceRes.regular,
      detectedPromotionalPrices: priceRes.promotional,
      detectedContacts: assetContacts,
      detectedAddresses: assetAddresses,
      detectedMarketingCopy: dedupeStrings(marketingLines),
      detectedPackagingTraits: packagingTraits,
      extractedStylePrinciples,
    });

    // Promote only explicit factual observations into confirmedFacts
    if (category === 'BRAND_LOGO') {
      hasOriginalLogo = true;
      logoAssetId = ref.id;
      if (detectedBrand && !confirmedBrand) {
        confirmedBrand = {
          value: detectedBrand,
          confidence: 0.92,
          sourceAssetId: ref.id,
          evidence: `Texto explícito associado ao activo de logótipo "${ref.name}".`,
        };
      } else {
        const inferredBrand = inferBrandHintFromFilename(ref.name);
        if (inferredBrand) {
          inferredInformation.push({
            field: 'brandName',
            possibleValue: inferredBrand,
            confidence: 0.54,
            rationale: `Sugerido pelo nome do ficheiro "${ref.name}" — não confirmado em texto OCR nem pelo utilizador.`,
            sourceAssetId: ref.id,
          });
        }
      }
    }

    if (category === 'PRODUCT_IMAGE' || category === 'EXISTING_ADVERTISEMENT' || category === 'PRODUCT_CATALOG') {
      if (productOrServiceText && !confirmedProduct) {
        confirmedProduct = {
          value: productOrServiceText,
          confidence: ref.ocrTextHint ? 0.93 : 0.85,
          sourceAssetId: ref.id,
          evidence: ref.ocrTextHint
            ? `Identificado no texto/OCR do activo "${ref.name}".`
            : `Fornecido na descrição do activo "${ref.name}".`,
        };
      } else if (!productOrServiceText) {
        const inferredProd = inferBrandHintFromFilename(ref.name);
        if (inferredProd) {
          inferredInformation.push({
            field: 'product',
            possibleValue: inferredProd,
            confidence: 0.58,
            rationale: `Possível produto sugerido pelo nome do ficheiro "${ref.name}" (requer confirmação visual ou textual).`,
            sourceAssetId: ref.id,
          });
        }
      }
      if (detectedBrand && !confirmedBrand) {
        confirmedBrand = {
          value: detectedBrand,
          confidence: 0.9,
          sourceAssetId: ref.id,
          evidence: `Detectado explicitamente em "${ref.name}".`,
        };
      }
      if (packagingTraits.length > 0) {
        visiblePackaging.push(...packagingTraits);
      }
      if (ref.extractedColors.length > 0 && category === 'PRODUCT_IMAGE') {
        productCharacteristics.push(
          `Cores intrínsecas do produto/embalagem a preservar no sujeito (${ref.extractedColors.slice(0, 3).join(', ')}) — NÃO usar como fundo do anúncio.`,
        );
      }
    }

    if (category === 'SERVICE_IMAGE' && productOrServiceText && !confirmedService) {
      confirmedService = {
        value: productOrServiceText,
        confidence: 0.88,
        sourceAssetId: ref.id,
        evidence: `Identificado no activo de serviço "${ref.name}".`,
      };
    }

    // Location hints ONLY in filenames remain strictly inferred (Test D guard!)
    const filenameCity = inferLocationHintFromFilename(ref.name);
    if (filenameCity && assetAddresses.length === 0) {
      inferredInformation.push({
        field: 'address',
        possibleValue: filenameCity,
        confidence: 0.35,
        rationale: `Palavra "${filenameCity}" aparece apenas no nome do ficheiro "${ref.name}" — nunca confirmada como morada.`,
        sourceAssetId: ref.id,
      });
    }

    // Add confirmed prices
    for (const item of priceRes.allItems) {
      allPriceItems.push({
        value: item,
        confidence: 0.95,
        sourceAssetId: ref.id,
        evidence: `Preço explicitamente legível em "${ref.name}".`,
      });
    }
    if (priceRes.promotional.length > 0 && !confirmedPromotionalPrice) {
      confirmedPromotionalPrice = {
        value: priceRes.promotional[0],
        confidence: 0.95,
        sourceAssetId: ref.id,
        evidence: `Preço promocional explícito detectado em "${ref.name}".`,
      };
    }
    if (priceRes.regular.length > 0 && !confirmedRegularPrice) {
      confirmedRegularPrice = {
        value: priceRes.regular[0],
        confidence: 0.94,
        sourceAssetId: ref.id,
        evidence: `Preço explícito detectado em "${ref.name}".`,
      };
    }

    // Add confirmed contacts
    for (const c of assetContacts) {
      contacts.push({
        value: c,
        confidence: 0.96,
        sourceAssetId: ref.id,
        evidence: `Contacto explícito detectado em "${ref.name}".`,
      });
    }

    // Add confirmed addresses
    for (const addr of assetAddresses) {
      addresses.push({
        value: addr,
        confidence: 0.9,
        sourceAssetId: ref.id,
        evidence: `Morada explícita detectada em "${ref.name}".`,
      });
    }

    // Add confirmed marketing copy
    for (const mc of marketingLines) {
      marketingCopy.push({
        value: mc,
        confidence: 0.91,
        sourceAssetId: ref.id,
        evidence: `Copy comercial visível em "${ref.name}".`,
      });
    }
  }

  // 2. Analyze factual content explicitly supplied in the user's idea text
  const ideaText = input.idea.trim();
  if (ideaText) {
    if (existingPromptText) {
      const subj = extractSubjectFromExistingPrompt(existingPromptText);
      if (subj && !confirmedProduct) {
        confirmedProduct = {
          value: subj,
          confidence: 0.9,
          sourceAssetId: 'existing_prompt_input',
          evidence: 'Sujeito principal extraído do prompt existente submetido pelo utilizador.',
        };
      }
    } else {
      const ideaPrices = detectPrices(ideaText);
      for (const item of ideaPrices.allItems) {
        if (!allPriceItems.some((p) => p.value === item)) {
          allPriceItems.push({
            value: item,
            confidence: 0.98,
            sourceAssetId: 'user_text_input',
            evidence: 'Fornecido directamente pelo utilizador.',
          });
        }
      }
      if (ideaPrices.promotional.length > 0 && !confirmedPromotionalPrice) {
        confirmedPromotionalPrice = {
          value: ideaPrices.promotional[0],
          confidence: 0.98,
          sourceAssetId: 'user_text_input',
          evidence: 'Preço promocional fornecido directamente pelo utilizador.',
        };
      }
      if (ideaPrices.regular.length > 0 && !confirmedRegularPrice) {
        confirmedRegularPrice = {
          value: ideaPrices.regular[0],
          confidence: 0.98,
          sourceAssetId: 'user_text_input',
          evidence: 'Preço fornecido directamente pelo utilizador.',
        };
      }

      const ideaContacts = detectContacts(ideaText);
      for (const c of ideaContacts) {
        if (!contacts.some((x) => x.value === c)) {
          contacts.push({
            value: c,
            confidence: 0.98,
            sourceAssetId: 'user_text_input',
            evidence: 'Contacto fornecido directamente pelo utilizador.',
          });
        }
      }

      const ideaAddresses = detectAddresses(ideaText);
      for (const a of ideaAddresses) {
        if (!addresses.some((x) => x.value === a)) {
          addresses.push({
            value: a,
            confidence: 0.95,
            sourceAssetId: 'user_text_input',
            evidence: 'Morada fornecida directamente pelo utilizador.',
          });
        }
      }

      const ideaBrand = ideaText.match(BRAND_LABEL_REGEX);
      if (ideaBrand && ideaBrand[1] && !confirmedBrand) {
        confirmedBrand = {
          value: ideaBrand[1].trim(),
          confidence: 0.96,
          sourceAssetId: 'user_text_input',
          evidence: 'Marca fornecida directamente pelo utilizador.',
        };
      }

      const ideaProdMatch = ideaText.match(PRODUCT_LABEL_REGEX);
      if (ideaProdMatch && ideaProdMatch[1] && !confirmedProduct) {
        confirmedProduct = {
          value: ideaProdMatch[1].trim(),
          confidence: 0.96,
          sourceAssetId: 'user_text_input',
          evidence: 'Produto fornecido directamente pelo utilizador.',
        };
      }

      if (PROMO_CUES_REGEX.test(ideaText) && !marketingCopy.some((m) => m.sourceAssetId === 'user_text_input')) {
        marketingCopy.push({
          value: ideaText.slice(0, 140),
          confidence: 0.92,
          sourceAssetId: 'user_text_input',
          evidence: 'Intenção promocional descrita pelo utilizador.',
        });
      }
    }
  }

  // Dedupe arrays
  const dedupeFacts = (arr: ConfirmedFactField[]): ConfirmedFactField[] => {
    const seen = new Set<string>();
    return arr.filter((item) => {
      const k = item.value.toLowerCase().trim();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const geminiStatus = getGeminiRuntimeStatus();
  const uninspectedAssetNames = input.references
    .filter((ref) => {
      const isBinaryMedia =
        ref.mediaKind === 'image' ||
        ref.mediaKind === 'video' ||
        ref.mediaKind === 'audio' ||
        /\.(png|jpe?g|webp|gif|mp4|mov|webm|mp3|wav|m4a)$/i.test(ref.name);
      return isBinaryMedia && !ref.ocrTextHint?.trim() && !ref.description?.trim();
    })
    .map((ref) => ref.name);

  const baseProfile: VerifiedAssetProfile = {
    profileId: `asset-prof-${Date.now()}`,
    generatedAt: new Date().toISOString(),
    extractionEngine: 'deterministic_local',
    providerStatus: geminiStatus.configured
      ? 'gemini_multimodal'
      : 'deterministic_local_no_vision',
    uninspectedAssetNames,
    assets,
    confirmedFacts: {
      product: confirmedProduct,
      service: confirmedService,
      brandName: confirmedBrand,
      hasOriginalLogo,
      logoAssetId,
      regularPrice: confirmedRegularPrice,
      promotionalPrice: confirmedPromotionalPrice,
      allPriceItems: dedupeFacts(allPriceItems),
      contacts: dedupeFacts(contacts),
      addresses: dedupeFacts(addresses),
      marketingCopy: dedupeFacts(marketingCopy),
      productCharacteristics: dedupeStrings(productCharacteristics),
      visiblePackaging: dedupeStrings(visiblePackaging),
      existingPromptText,
    },
    inferredInformation,
    missingInformation: [],
    compactConfirmation: {
      product: '',
      brand: '',
      price: '',
      contact: '',
      promotionalInfo: '',
    },
    essentialQuestionPtMz: null,
  };

  const merged = applyConfirmedOverrides(baseProfile, input.confirmedOverrides);
  return VerifiedAssetProfileSchema.parse(merged);
}

function applyConfirmedOverrides(
  profile: VerifiedAssetProfile,
  overrides?: AssetExtractionInput['confirmedOverrides'],
): VerifiedAssetProfile {
  const cf = { ...profile.confirmedFacts };
  if (overrides) {
    if (overrides.product?.trim()) {
      cf.product = {
        value: overrides.product.trim(),
        confidence: 1,
        sourceAssetId: 'user_confirmed',
        evidence: 'Confirmado ou corrigido pelo utilizador.',
      };
    }
    if (overrides.brand?.trim()) {
      cf.brandName = {
        value: overrides.brand.trim(),
        confidence: 1,
        sourceAssetId: 'user_confirmed',
        evidence: 'Confirmado ou corrigido pelo utilizador.',
      };
    }
    if (overrides.price?.trim()) {
      const val = overrides.price.trim();
      cf.promotionalPrice = cf.promotionalPrice
        ? {
            value: val,
            confidence: 1,
            sourceAssetId: 'user_confirmed',
            evidence: 'Preço confirmado pelo utilizador.',
          }
        : undefined;
      cf.regularPrice = {
        value: val,
        confidence: 1,
        sourceAssetId: 'user_confirmed',
        evidence: 'Preço confirmado pelo utilizador.',
      };
      if (!cf.allPriceItems.some((p) => p.value === val)) {
        cf.allPriceItems = [
          {
            value: val,
            confidence: 1,
            sourceAssetId: 'user_confirmed',
            evidence: 'Preço confirmado pelo utilizador.',
          },
          ...cf.allPriceItems,
        ];
      }
    }
    if (overrides.contact?.trim()) {
      const val = overrides.contact.trim();
      cf.contacts = [
        {
          value: val,
          confidence: 1,
          sourceAssetId: 'user_confirmed',
          evidence: 'Contacto confirmado pelo utilizador.',
        },
      ];
    }
    if (overrides.promotionalInfo?.trim()) {
      const val = overrides.promotionalInfo.trim();
      cf.marketingCopy = [
        {
          value: val,
          confidence: 1,
          sourceAssetId: 'user_confirmed',
          evidence: 'Informação promocional confirmada pelo utilizador.',
        },
        ...cf.marketingCopy.filter((m) => m.value !== val),
      ];
    }
  }

  // Strictly separate missingInformation (NEVER invent values)
  const missing: MissingFactItem[] = [];
  const hasAnyProductAsset = profile.assets.some(
    (a) => a.category === 'PRODUCT_IMAGE' || a.category === 'SERVICE_IMAGE' || a.category === 'EXISTING_ADVERTISEMENT',
  );
  const hasProductOrService = Boolean(
    cf.product?.value || cf.service?.value || cf.existingPromptText || hasAnyProductAsset,
  );
  if (!hasProductOrService) {
    missing.push({
      field: 'product',
      importance: 'essential',
      placeholderToken: '[INSERIR PRODUTO OU SERVIÇO]',
      shortQuestionPtMz: 'Qual é o produto ou serviço principal que queres divulgar?',
    });
  }
  if (!cf.brandName?.value && !cf.hasOriginalLogo) {
    missing.push({
      field: 'brandName',
      importance: 'optional',
      placeholderToken: '[INSERIR NOME DA MARCA]',
    });
  }
  if (!cf.regularPrice?.value && !cf.promotionalPrice?.value && cf.allPriceItems.length === 0) {
    missing.push({
      field: 'price',
      importance: 'optional',
      placeholderToken: '[INSERIR PREÇO EM MT]',
    });
  }
  if (cf.contacts.length === 0) {
    missing.push({
      field: 'contact',
      importance: 'optional',
      placeholderToken: '[INSERIR CONTACTO WHATSAPP]',
    });
  }
  if (cf.addresses.length === 0) {
    missing.push({
      field: 'address',
      importance: 'optional',
      placeholderToken: '[INSERIR MORADA]',
    });
  }
  if (cf.marketingCopy.length === 0 && !cf.promotionalPrice?.value) {
    missing.push({
      field: 'promotionalInfo',
      importance: 'optional',
      placeholderToken: '[INSERIR OFERTA OU CONDIÇÕES]',
    });
  }

  // Compact confirmation panel strictly reads confirmedFacts (NEVER inferredInformation!)
  const priceDisplay =
    cf.promotionalPrice?.value ||
    cf.regularPrice?.value ||
    (cf.allPriceItems.length > 0 ? cf.allPriceItems.map((i) => i.value).join(' | ') : '');

  return {
    ...profile,
    confirmedFacts: cf,
    missingInformation: missing,
    compactConfirmation: {
      product: cf.product?.value || cf.service?.value || '',
      brand: cf.brandName?.value || '',
      price: priceDisplay,
      contact: cf.contacts[0]?.value || '',
      promotionalInfo: cf.marketingCopy[0]?.value || '',
    },
    essentialQuestionPtMz: hasProductOrService
      ? null
      : 'Qual é o produto ou serviço principal que queres divulgar?',
  };
}
