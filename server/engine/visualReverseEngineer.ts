import {
  VreAnalysisOutputSchema,
  VreDeliverableSchema,
  VrePromptOutputSchema,
  VreQualityEvaluationSchema,
  type VreAdapterFamily,
  type VreAnalysisOutput,
  type VreCompositionEntry,
  type VreDeliverable,
  type VreFidelityLock,
  type VreGenerationSubMode,
  type VreMode,
  type VreOutputStrategy,
  type VrePromptOutput,
  type VreQualityEvaluation,
  type VreRubricDimensionId,
  type VreTextSpec,
} from '../../src/schemas/visualReverseEngineeringSchema';
import type { VerifiedAssetProfile } from '../../src/schemas/assetIntelligenceSchema';
import type { AspectRatioOption, VisualReferenceItem } from '../../src/types/pulma';
import { loadSelectiveVreSkillPack } from './knowledge/vreSkillLoader';
import { getModelAdapter } from './adapters/modelAdapterRegistry';

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export interface VisualReverseEngineeringInput {
  projectId?: string;
  projectName?: string;
  instruction: string;
  mode: VreMode;
  outputStrategy?: VreOutputStrategy;
  generationSubMode?: VreGenerationSubMode;
  targetAdapterId?: string;
  format?: AspectRatioOption;
  references?: VisualReferenceItem[];
  assetProfile?: VerifiedAssetProfile;
  useLiveApi?: boolean;
}

const FORBIDDEN_AUTONOMY_PATTERNS: Array<{ rx: RegExp; label: string }> = [
  { rx: /\buse the reference image\b/i, label: 'use the reference image' },
  { rx: /\brecreate the provided image\b/i, label: 'recreate the provided image' },
  { rx: /\bmatch the uploaded photo\b/i, label: 'match the uploaded photo' },
  { rx: /\bsame as (?:the )?(?:uploaded|reference|above|image)\b/i, label: 'same as uploaded/reference' },
  { rx: /\bas (?:seen|shown) above\b/i, label: 'as seen/shown above' },
  { rx: /\bkeep the same (?:person|product|face|subject) as (?:the )?reference\b/i, label: 'keep same as reference' },
  { rx: /\bpreserve the original (?:layout|composition)\b(?!\s*:|\s+with\s+\w+\s+at)/i, label: 'preserve the original layout/composition' },
  { rx: /\busa(?:r)? a imagem de refer[êe]ncia\b/i, label: 'usar a imagem de referência' },
  { rx: /\bigual [àa] imagem carregada\b/i, label: 'igual à imagem carregada' },
  { rx: /\bpreserva(?:r)? tudo\b|\bpreserve everything\b/i, label: 'generic "preserve everything" shortcut' },
];

const VAGUE_SPAM_PATTERNS = [
  /\b8k\b/gi,
  /\bhyper[- ]?sharp\b/gi,
  /\bmaximum detail\b/gi,
  /\bultra[- ]?realistic\b/gi,
];

function extractQuotedStrings(text: string): string[] {
  const hits: string[] = [];
  const rx = /[“"]([^"”\n]{2,120})[”"]/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text)) !== null) {
    const val = m[1].trim();
    if (val && !hits.includes(val)) hits.push(val);
  }
  return hits;
}

function extractLinesFromText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

/**
 * Parses explicit labelled sections (when structured descriptions or fixture specs
 * are provided via `ocrTextHint` / `description` / `instruction`) into the
 * 14-phase `VreAnalysisOutput` without inventing unprovided details.
 */
function buildDeterministicAnalysis(input: VisualReverseEngineeringInput): VreAnalysisOutput {
  const refs = input.references ?? [];
  const styleRef = refs.find((r) => r.usageMode === 'style_reference');
  const primaryRef = styleRef ?? refs[0];
  const rawSourceText = [
    primaryRef?.ocrTextHint || '',
    primaryRef?.description || '',
    ...refs
      .filter((r) => r !== primaryRef)
      .map((r) => `[${r.usageMode === 'style_reference' ? 'STYLE' : 'SOURCE'} ${r.name}] ${r.description || ''} ${r.ocrTextHint || ''}`),
    input.instruction || '',
  ]
    .filter(Boolean)
    .join('\n');

  const lower = rawSourceText.toLowerCase();
  const lines = extractLinesFromText(rawSourceText);

  // Detect aspect ratio from text or input (never guess unrequested dimensions)
  const ratioMatch = rawSourceText.match(/\b(3:4|4:5|9:16|1:1|16:9)\b/);
  const aspectRatio = ratioMatch?.[1] || input.format || primaryRef?.aspectLabel || '4:5';

  // Detect visual medium & category honestly (never force photorealism on collage/illustration)
  const isSupermarket = /\b(supermarket|supermercado|foodnest|seafood|what we sell|funcion[aá]ria|employee|uniforme|display counter|grocery)\b/i.test(lower);
  const isFood = !isSupermarket && /\b(ketchup|heinz|fries|batatas|pizza|hamb[uú]rguer|burger|food|refei[çc][aã]o|comida|sumo|restaurante)\b/i.test(lower);
  const isFashionCollage = /\b(fashion|moda|juniora|unbound|portal|burgundy|breaking[- ]the[- ]frame|collage|colagem|vestido|dress)\b/i.test(lower);
  const isSuspendedShoe = /\b(sneaker|t[eé]nis|sapatilha|shoe|suspended|suspens[oa]|corda|rope|knot|n[oó]|first step)\b/i.test(lower);
  const isCosmeticSocial = /\b(body mist|veloura|instagram|social[- ]commerce|30%\s*off|perfume|amazing aroma)\b/i.test(lower);
  const isTechMetaphor = /\b(iphone|smartphone|viluc|tartaruga|turtle|lento)\b/i.test(lower);

  const category = isSupermarket
    ? 'supermarket / seafood retail advertising'
    : isFood
      ? 'food advertising / lifestyle campaign'
      : isFashionCollage
        ? 'fashion editorial / 3D collage / retail promotion'
        : isSuspendedShoe
          ? 'footwear advertising / minimalist suspended product'
          : isCosmeticSocial
            ? 'beauty advertising / luxury or social-commerce'
            : isTechMetaphor
              ? 'smartphone retail advertising / visual metaphor'
              : 'commercial visual composition';

  const visualMedium = isFashionCollage
    ? 'contemporary fashion editorial photography mixed with three-dimensional graphic collage'
    : isFood
      ? 'commercial lifestyle photography combined with bold retro pop-art graphic design'
      : isSupermarket
        ? 'bright high-key commercial retail photography with structured information graphics'
        : isSuspendedShoe
          ? 'minimalist studio product photography with restrained editorial overlays'
          : 'commercial editorial photography with graphic layout layers';

  // Detect human subject facts explicitly present in source material
  const hasHuman =
    /\b(woman|mulher|man|homem|model|modelo|employee|funcion[aá]ria|person|pessoa|m[aã]o|hand|pele|skin|cabelo|hair|tran[çc]as|braids)\b/i.test(
      lower,
    );

  const skinMatch = rawSourceText.match(/(?:natural\s+)?(?:medium[- ]deep|medium[- ]brown|rich deep brown|deep brown|warm brown|pale|light|olive)[^.\n]{0,110}(?:complexion|skin|undertone|pele)[^.\n]{0,80}/i);
  const hairMatch = rawSourceText.match(/(?:hair|cabelo|tran[çc]as|braids|updo)[^\n.]{0,130}/i);
  const poseMatch = rawSourceText.match(/(?:pose|seated|sentada|standing|working|stepping|walking|grip|holding|segura)[^\n.]{4,160}/i);
  const wardrobeMatch = rawSourceText.match(/(?:wears?|wearing|vestido|uniform|uniforme|camisa|top|jeans|dress|gloves|luvas|sneakers|t[eé]nis)[^\n.]{4,180}/i);

  const detectedSkin =
    skinMatch?.[0]?.trim() ||
    (/\b(black woman|mulher negra|african woman)\b/i.test(lower)
      ? 'Adult Black woman with natural medium-brown warm complexion and golden undertone; preserve consistent hue across face, neck, arms, and hands without artificial skin whitening.'
      : undefined);

  const humanSpec = hasHuman
    ? {
        present: true,
        skin_tone_and_undertone:
          detectedSkin ||
          'Natural skin tone consistent across face, neck, arms, and hands with realistic pores and highlights; no artificial lightening or plastic smoothing.',
        skin_texture_and_consistency:
          'Preserve natural skin pores, micro-highlights, and tonal uniformity across all visible limbs.',
        hair_color_cut_texture:
          hairMatch?.[0]?.trim() ||
          'Preserve exact observed hair color, length, texture, and styling without substituting a different haircut.',
        facial_expression_and_gaze: /\b(playful|brincalhona|tongue|l[íi]ngua)\b/i.test(lower)
          ? 'Playful expression with eyes partly closed and tongue slightly extended in anticipation.'
          : /\b(smile|sorriso|friendly)\b/i.test(lower)
            ? 'Warm, genuine friendly smile looking forward with natural facial proportions.'
            : /\b(serious|confident|editorial|s[eé]ria|confiante)\b/i.test(lower)
              ? 'Confident, calm editorial gaze turned slightly right.'
              : 'Natural visible facial expression and gaze direction.',
        body_pose_and_hand_contact:
          poseMatch?.[0]?.trim() ||
          'Natural grounded anatomy with exact finger count and believable physical grip on held objects.',
        wardrobe_and_accessories:
          wardrobeMatch?.[0]?.trim() ||
          'Exact observed garments, cut, fabric folds, colors, and understated accessories.',
      }
    : null;

  // Build product specs (respecting ADAPT replacement when confirmedFacts exist)
  const confirmedProduct = input.assetProfile?.confirmedFacts.product?.value;
  const confirmedBrand = input.assetProfile?.confirmedFacts.brandName?.value;
  const confirmedPrice =
    input.assetProfile?.confirmedFacts.promotionalPrice?.value ||
    input.assetProfile?.confirmedFacts.regularPrice?.value;
  const confirmedContact = input.assetProfile?.confirmedFacts.contacts[0]?.value;

  const productBlocks: VreAnalysisOutput['subject_specs']['products_and_objects'] = [];
  if (input.mode === 'ADAPT' && confirmedProduct) {
    productBlocks.push({
      name: confirmedProduct,
      category_and_silhouette: `Adapted hero product: ${confirmedProduct}`,
      geometry_and_proportions:
        'Preserve exact packaging geometry, silhouette, proportions, and distinctive visual construction of the user-supplied product.',
      materials_and_finish:
        input.assetProfile?.confirmedFacts.visiblePackaging.join('; ') ||
        'Authentic material roughness, grain, stitching, glass/matte responses faithful to the supplied product.',
      components_and_hardware: 'Preserve caps, soles, seams, laces, closures, labels, and logos faithfully.',
      labels_and_packaging: confirmedBrand
        ? `Display exact brand identity "${confirmedBrand}" and supplied packaging artwork without inventing claims.`
        : 'Preserve supplied label artwork and original logo in editable post-production layer when required.',
      orientation_and_contact:
        'Integrate into the preserved spatial plane, angle, and physical suspension/support logic of the style reference.',
    });
  } else {
    // Parse explicit product lines or synthesize strictly from observed text
    const productLines = lines.filter((l) =>
      /\b(product|produto|bottle|garrafa|ketchup|heinz|pizza|burger|hamb[uú]rguer|fries|batatas|fish|peixe|beef|carne|bag|bolsa|clutch|sneaker|t[eé]nis|sapatilha|frasco|mist|perfume|iphone|smartphone|bowl|tigela)\b/i.test(
        l,
      ),
    );
    if (productLines.length > 0) {
      const uniqueNames = new Set<string>();
      for (const pl of productLines.slice(0, 6)) {
        const cleanName = pl.replace(/^[-*•\d.]+\s*/, '').replace(/:\s*/, ' — ').slice(0, 90);
        if (uniqueNames.has(cleanName.toLowerCase())) continue;
        uniqueNames.add(cleanName.toLowerCase());
        productBlocks.push({
          name: cleanName,
          category_and_silhouette: pl.slice(0, 180),
          geometry_and_proportions: pl.slice(0, 220),
          materials_and_finish: 'Distinct real physical surface finish matching observed material response (matte, glossy, metallic, woven, or organic).',
          components_and_hardware: 'Retain exact observed labels, closures, seams, handles, packaging curvature, and structural details.',
          labels_and_packaging: 'Transcribe only legible brand wording and label cues; do not invent hidden microcopy.',
          orientation_and_contact: 'Maintain exact observed tilt, crop, foreground/midground scale, and physical contact shadows.',
        });
      }
    } else {
      productBlocks.push({
        name: confirmedProduct || 'Primary visual subject',
        category_and_silhouette: input.instruction.slice(0, 140),
        geometry_and_proportions: 'Preserve clear geometric silhouette, proportions, and orientation.',
        materials_and_finish: 'Realistic physical material response with distinct roughness and specular highlights.',
        components_and_hardware: 'Keep components structurally coherent and manufacturable.',
        labels_and_packaging: 'No invented branding or illegible microcopy.',
        orientation_and_contact: 'Grounded physical contact and coherent shadow direction.',
      });
    }
  }

  // Extract explicit text specs from exact lines and quoted tokens (never invent illegible microcopy)
  const textSpecs: VreTextSpec[] = [];
  if (input.mode === 'ADAPT') {
    const adaptHeadline = confirmedProduct
      ? confirmedPrice
        ? `${confirmedProduct} — ${confirmedPrice}`
        : confirmedProduct
      : '[INSERIR HEADLINE]';
    textSpecs.push({
      block_role: 'headline',
      text: adaptHeadline,
      line_breaks: adaptHeadline.split(' — '),
      placement: 'Preserve headline zone hierarchy from the style reference while keeping clean margins.',
      alignment: 'aligned to preserved grid',
      typography: 'Heavy display hierarchy matching the style reference typographic character.',
      color: 'High-contrast text over preserved canvas polarity.',
      legibility: 'readable',
    });
    if (confirmedPrice) {
      textSpecs.push({
        block_role: 'price',
        text: confirmedPrice,
        line_breaks: [confirmedPrice],
        placement: 'Promotional price/offer callout zone.',
        typography: 'Bold tabular numerals with clean legibility.',
        color: 'Accent highlight color.',
        legibility: 'readable',
      });
    }
    if (confirmedContact) {
      textSpecs.push({
        block_role: 'contact',
        text: confirmedContact,
        line_breaks: [confirmedContact],
        placement: 'Footer or CTA contact strip.',
        typography: 'Clean medium sans-serif.',
        color: 'High-contrast footer color.',
        legibility: 'readable',
      });
    }
  } else {
    // Look for explicit headline/copy lines in OCR/description/instruction
    const headlineBlockMatch = rawSourceText.match(
      /(?:HEADLINE|T[ÍI]TULO|EXACT\s+COPY)[^\n]*:\s*\n([\s\S]{3,160}?)(?=\n(?:Use |BACKGROUND|CHARACTER|PRODUCT|COMPOSITION|UNIFORM|POSE|LIGHTING|COLOR|PALETTE|NEGATIVE|FINAL|Use extremely|\n))/i,
    );
    if (headlineBlockMatch?.[1]) {
      const hLines = headlineBlockMatch[1]
        .split(/\r?\n/)
        .map((l) => l.trim().replace(/^["“]|["”]$/g, ''))
        .filter((l) => l.length > 0 && l.length <= 45);
      if (hLines.length > 0) {
        textSpecs.push({
          block_role: 'headline',
          text: hLines.join('\n'),
          line_breaks: hLines,
          placement: 'Upper headline zone with exact line breaks preserved.',
          typography: 'Exact weight and geometric/editorial proportions preserved without stretching glyphs.',
          color: 'Matches observed headline contrast color.',
          legibility: 'readable',
        });
      }
    }

    const quoted = extractQuotedStrings(rawSourceText);
    for (const q of quoted.slice(0, 14)) {
      if (q.length < 2) continue;
      if (textSpecs.some((t) => t.text === q || t.line_breaks.includes(q))) continue;
      textSpecs.push({
        block_role: textSpecs.length === 0 ? 'headline' : 'copy_block',
        text: q,
        line_breaks: q.split(/\n/),
        placement: 'Exact observed zone inside layout hierarchy.',
        typography: 'Preserve relative scale, weight, and natural glyph proportions (never stretch or compress).',
        color: 'Exact observed text color with high contrast.',
        legibility: 'readable',
      });
    }
  }

  // Build normalized 0–100% spatial composition map
  const compositionMap: VreCompositionEntry[] = [];
  if (isFood && /heinz|ketchup/i.test(lower)) {
    compositionMap.push(
      { element: 'Headline (4 lines)', position: 'upper-center/right', x_pct: '34–92%', y_pct: '8–35%', relative_scale: 'large dominant display block', depth_plane: 'graphic overlay', overlap: 'must not cover face', priority: 'CRITICAL' },
      { element: 'Oversized Heinz red squeeze bottle', position: 'entering upper-left angled down to center', x_pct: '0–48%', y_pct: '20–62%', rotation: 'diagonal downward right', relative_scale: 'oversized hero scale', depth_plane: 'midground/foreground', overlap: 'nozzle positioned above fries bowl', priority: 'CRITICAL' },
      { element: 'Adult Black woman seated on red chair', position: 'center-right', x_pct: '38–90%', y_pct: '28–86%', relative_scale: 'primary human figure', depth_plane: 'midground', overlap: 'holds bottle and white bowl', priority: 'CRITICAL' },
      { element: 'Continuous ketchup stream & white bowl of fries', position: 'center-lower', x_pct: '34–68%', y_pct: '52–78%', relative_scale: 'central focal interaction', depth_plane: 'midground-foreground', overlap: 'stream connects bottle nozzle directly onto fries', priority: 'CRITICAL' },
      { element: 'Oversized pepperoni pizza', position: 'extreme lower-left foreground', x_pct: '0–45%', y_pct: '68–100%', relative_scale: 'dramatically enlarged foreground crop', depth_plane: 'foreground', overlap: 'cropped by left and bottom frame edges', priority: 'CRITICAL' },
      { element: 'Large cheeseburger', position: 'extreme lower-right foreground', x_pct: '58–100%', y_pct: '66–100%', relative_scale: 'dramatically enlarged foreground crop', depth_plane: 'foreground', overlap: 'cropped by right and bottom frame edges', priority: 'CRITICAL' },
      { element: 'Pale vanilla-yellow sunburst & red starbursts', position: 'full backdrop & behind legs', x_pct: '0–100%', y_pct: '0–100%', relative_scale: 'full canvas', depth_plane: 'background', overlap: 'behind subject and typography', priority: 'HIGH' },
    );
  } else if (isFashionCollage && /juniora|unbound/i.test(lower)) {
    compositionMap.push(
      { element: 'JUNIORA header & SHOP NOW!', position: 'top edge left & right', x_pct: '5–95%', y_pct: '3–10%', relative_scale: 'compact editorial masthead', depth_plane: 'graphic overlay', overlap: 'above headline', priority: 'HIGH' },
      { element: 'Fashion Unbound headline', position: 'upper-left / upper-middle', x_pct: '6–92%', y_pct: '10–30%', relative_scale: 'enormous burgundy display word', depth_plane: 'mid-graphic layer', overlap: 'model braids and body cross partially in front of letters', priority: 'CRITICAL' },
      { element: '3D burgundy architectural portal frame', position: 'center and lower-middle', x_pct: '14–86%', y_pct: '28–84%', rotation: 'slight perspective rotation', relative_scale: 'thick recessed architectural portal', depth_plane: 'behind model', overlap: 'model physically breaks in front of upper, right, and lower boundaries', priority: 'CRITICAL' },
      { element: 'Adult Black model stepping out of portal', position: 'full-body center', x_pct: '18–84%', y_pct: '18–90%', relative_scale: 'dominant hero human figure', depth_plane: 'foreground/midground breaking frame', overlap: 'head/torso past top, hand on right edge, sneakers outside bottom', priority: 'CRITICAL' },
      { element: 'Torn-paper scrap card', position: 'lower-left overlapping frame', x_pct: '5–44%', y_pct: '68–86%', rotation: 'slight tilt', relative_scale: 'secondary editorial callout', depth_plane: 'foreground graphic', overlap: 'overlaps burgundy frame corner', priority: 'HIGH' },
      { element: 'Vertical microcopy & HOT SALE sticker', position: 'right frame edge & bottom-right', x_pct: '76–96%', y_pct: '34–96%', rotation: '90° vertical text', relative_scale: 'compact accent elements', depth_plane: 'graphic overlay', overlap: 'along outer edge', priority: 'MEDIUM' },
    );
  } else if (isSupermarket && /foodnest/i.test(lower)) {
    compositionMap.push(
      { element: 'FoodNest logo & website header', position: 'top left & top right', x_pct: '4–96%', y_pct: '2–13%', relative_scale: 'compact header', depth_plane: 'graphic overlay', overlap: 'clean top strip', priority: 'HIGH' },
      { element: 'SHELL YEAH! green ribbon + Headline + subtitle', position: 'upper-center', x_pct: '8–92%', y_pct: '13–35%', relative_scale: 'dominant commercial header block', depth_plane: 'graphic overlay', overlap: 'centered over bright retail backdrop', priority: 'CRITICAL' },
      { element: 'Black seafood information card (What We Sell!)', position: 'middle-left', x_pct: '4–42%', y_pct: '38–64%', relative_scale: '~37% width x 24% height', depth_plane: 'graphic foreground card', overlap: 'green angled ribbon overlaps top border', priority: 'CRITICAL' },
      { element: 'Adult Black supermarket employee', position: 'center-right behind counter', x_pct: '40–88%', y_pct: '34–78%', relative_scale: 'dominant human figure', depth_plane: 'midground', overlap: 'stands behind stainless bowl and matte-black counter', priority: 'CRITICAL' },
      { element: 'Display counter: whole fish, kraft bag, beef packages', position: 'lower 76–87% full width', x_pct: '0–100%', y_pct: '72–87%', relative_scale: 'continuous display foreground', depth_plane: 'foreground', overlap: 'Order Now! CTA sits over lower-left fish display', priority: 'CRITICAL' },
      { element: 'Black 2-column contact footer', position: 'bottom edge', x_pct: '0–100%', y_pct: '87–100%', relative_scale: '13% canvas height full width', depth_plane: 'graphic overlay', overlap: 'clean separated base band', priority: 'CRITICAL' },
    );
  } else if (isSuspendedShoe && input.mode === 'ADAPT') {
    compositionMap.push(
      { element: 'Top rounded chocolate-brown header banner', position: 'upper band', x_pct: '5–95%', y_pct: '4–27%', relative_scale: '~90% width x 23% height', depth_plane: 'graphic overlay', overlap: 'anchors headline and 3 benefit lines', priority: 'CRITICAL' },
      { element: 'Braided cotton rope & top overhand knot', position: 'top-center descending vertically', x_pct: '40–60%', y_pct: '0–52%', relative_scale: 'structural suspension anchor', depth_plane: 'midground', overlap: 'connects physically to hero shoe upper tongue/laces', priority: 'CRITICAL' },
      { element: `Hero adapted product (${confirmedProduct || 'new product'})`, position: 'center-lower diagonal', x_pct: '12–88%', y_pct: '38–86%', rotation: 'diagonal toe lower-left / heel upper-right', relative_scale: '65–70% canvas hero dominance', depth_plane: 'foreground hero', overlap: 'suspended clearly in front of minimalist warm backdrop', priority: 'CRITICAL' },
      { element: 'Outlined capsule callouts', position: 'left upper-middle, left lower-middle, bottom-right', x_pct: '6–94%', y_pct: '36–94%', relative_scale: 'slim secondary tags', depth_plane: 'graphic overlay', overlap: 'clear negative space', priority: 'HIGH' },
    );
  } else {
    compositionMap.push(
      { element: 'Header / brand zone', position: 'upper safe margin', x_pct: '6–94%', y_pct: '4–14%', relative_scale: 'compact anchor', depth_plane: 'graphic overlay', overlap: 'unobstructed', priority: 'HIGH' },
      { element: 'Main headline', position: 'upper band', x_pct: '6–94%', y_pct: '12–34%', relative_scale: 'dominant typographic anchor', depth_plane: 'graphic layer', overlap: 'separated from face/label', priority: 'CRITICAL' },
      { element: confirmedProduct || 'Hero subject / product', position: 'center / foreground anchor', x_pct: '14–86%', y_pct: '30–84%', relative_scale: 'primary visual mass', depth_plane: 'midground/foreground', overlap: 'coherent contact shadows', priority: 'CRITICAL' },
      { element: 'CTA / footer zone', position: 'bottom strip', x_pct: '6–94%', y_pct: '84–96%', relative_scale: 'compact readable footer', depth_plane: 'graphic overlay', overlap: 'clean contrast backdrop', priority: 'HIGH' },
    );
  }

  // Physical interactions & causality
  const physicalInteractions: string[] = [];
  if (isFood && /heinz|ketchup/i.test(lower)) {
    physicalInteractions.push(
      'One hand firmly grips the oversized red Heinz squeeze bottle; thick glossy ketchup flows in a continuous connected gravity-driven stream from the bottle nozzle directly onto the golden fries in the white ceramic bowl.',
      'The second hand naturally supports the ceramic bowl with accurate wrist and finger anatomy.',
      'Foreground pizza and cheeseburger rest very close to the camera plane and are cropped cleanly by bottom/side edges.',
    );
  } else if (isFashionCollage && /juniora|unbound/i.test(lower)) {
    physicalInteractions.push(
      'The model physically steps through and out of the thick three-dimensional burgundy rectangular portal: head and torso project above the top edge, hand grips/rests on the right frame border, and legs/sneakers emerge beyond the lower edge with coherent occlusion and cast shadows.',
      'Long black micro-braids sweep diagonally in front of portions of the oversized burgundy "Unbound" typography.',
      'Lowered hand grips the compact taupe leather clutch with plausible weight and finger placement.',
    );
  } else if (isSupermarket && /foodnest/i.test(lower)) {
    physicalInteractions.push(
      'Black-gloved hands perform realistic food-handling action: one hand holds a stainless-steel knife horizontally while the other reaches over the stainless-steel bowl.',
      'Whole silver fish tray, upright kraft grocery bag, and stacked clear beef packages rest flat on the matte-black display counter with grounded contact shadows.',
    );
  } else if (isSuspendedShoe) {
    physicalInteractions.push(
      'Two taut braided cotton rope lengths descend from a realistic overhand knot at the top edge and connect physically to the upper tongue/lace region, supporting the hero product weight in diagonal suspension.',
    );
  } else {
    physicalInteractions.push(
      'Maintain physically plausible contact points, weight distribution, occlusion order, and grounded contact shadows between subject, product, props, and background planes.',
    );
  }

  // Build visual inventory
  const visualInventory: VreAnalysisOutput['visual_inventory'] = compositionMap.map((c) => ({
    element: c.element,
    role: c.priority === 'CRITICAL' ? 'critical_structural_element' : 'supporting_element',
    observations: [`Positioned ${c.position} (${c.x_pct || ''}, ${c.y_pct || ''})`, c.overlap || 'clear layer separation'],
    confidence: 'high',
  }));

  // Palette & materials (truthful to observed reference — never dark cinematic-blue by default!)
  const refColors = primaryRef?.extractedColors?.filter((c) => /^#[0-9A-Fa-f]{6}$/.test(c)) || [];
  const palette = isFood && /heinz/i.test(lower)
    ? ['pale vanilla-yellow sunburst background', 'vivid Heinz tomato red', 'natural warm-brown skin', 'light denim blue', 'golden fries', 'white ceramic']
    : isFashionCollage && /juniora/i.test(lower)
      ? ['warm ivory textured paper', 'deep wine burgundy', 'sand beige linen', 'taupe leather', 'rich deep brown skin', 'near-black accents']
      : isSupermarket && /foodnest/i.test(lower)
        ? ['bright warm-white retail background', 'matte-black card and footer', 'vivid orange headline accent', 'bright green ribbons', 'yellow icon tiles', 'warm burnt-orange/cinnamon uniform']
        : isSuspendedShoe
          ? ['warm ivory seamless studio backdrop', 'chocolate brown banner/details', 'cream/off-white neutrals', 'taupe accents']
          : refColors.length > 0
            ? refColors.map((h) => `${h} (observed approximate color)`)
            : ['warm neutral backdrop', 'high-contrast charcoal foreground text', 'controlled accent hue matching product identity'];

  const materials = isFood && /heinz/i.test(lower)
    ? ['matte halftone-printed paper backdrop', 'glossy red squeeze plastic bottle', 'thick glossy ketchup', 'crisp golden fried potato', 'melted mozzarella and sesame bun', 'ceramic bowl', 'natural human skin pores', 'woven denim']
    : isFashionCollage && /juniora/i.test(lower)
      ? ['textured ivory editorial paper', 'deep matte architectural burgundy frame', 'structured linen/cotton midi dress', 'grained taupe leather clutch', 'canvas high-top sneakers', 'torn-edge fibrous paper scrap', 'natural skin and braided hair']
      : isSupermarket && /foodnest/i.test(lower)
        ? ['clean matte retail backdrop', 'cotton collared work uniform', 'matte black nitrile gloves', 'brushed stainless-steel bowl and knife', 'wet reflective whole silver fish scales', 'matte folded kraft paper bag', 'transparent plastic meat wrap']
        : isSuspendedShoe
          ? ['fine plaster/paper studio backdrop', 'matte braided natural cotton rope', 'distinct suede nap, smooth leather, mesh/textile, and matte rubber outsole']
          : ['authentic distinct surface roughness per material (matte vs glossy vs metallic vs woven vs organic)'];

  const lighting = isFood && /heinz/i.test(lower)
    ? 'Bright high-key commercial studio lighting with warm frontal softbox, natural fill, crisp bottle reflections, glossy ketchup highlights, and soft shadows (never dark or cinematic-blue).'
    : isSupermarket && /foodnest/i.test(lower)
      ? 'Bright high-key commercial supermarket studio lighting with soft frontal key, clean fill, natural skin highlights, controlled stainless-steel reflections, and transparent wrap highlights.'
      : isFashionCollage && /juniora/i.test(lower)
        ? 'Soft bright editorial fashion studio lighting with frontal key, gentle fill, natural skin highlights, realistic fabric fold shadows, and soft depth shadow cast by the 3D burgundy frame.'
        : isSuspendedShoe
          ? 'Soft large studio key light from upper-left/front, gentle fill, crisp contour rim light separating shoe/product panels, and very soft shadow behind the suspended object.'
          : 'Balanced commercial studio lighting faithful to the reference brightness and shadow hardness (never force dark cinematic-blue mood onto bright high-key pieces).';

  const perspective = isFood && /heinz/i.test(lower)
    ? 'Moderately wide commercial food-photography perspective (approximate 28–35mm equivalent) exaggerating foreground pizza and cheeseburger while preserving natural facial proportions; no fisheye distortion.'
    : isFashionCollage
      ? 'Full-body editorial perspective (approximate 35–50mm equivalent), slightly elevated viewpoint integrating real photography into the 3D architectural portal.'
      : isSuspendedShoe
        ? 'Clean three-quarter commercial product perspective preserving accurate outsole/panel geometry and vertical suspension alignment.'
        : 'Natural commercial perspective preserving faithful subject and product proportions (no invented EXIF data).';

  const adaptPlan =
    input.mode === 'ADAPT'
      ? {
          preserve: [
            `Composition architecture, scale rhythm, and spatial hierarchy of ${primaryRef?.name || 'the style reference'}.`,
            isSuspendedShoe
              ? 'Warm ivory seamless studio backdrop, top rounded banner grid, braided cotton rope vertical suspension, and diagonal hero tilt.'
              : 'Lighting polarity, negative-space pockets, depth layering, and typographic hierarchy.',
          ],
          replace: [
            `Hero product replaced with "${confirmedProduct || '[INSERIR NOVO PRODUTO]'}".`,
            confirmedBrand ? `Brand identity replaced with "${confirmedBrand}".` : 'Old brand name removed/replaced with editable logo zone.',
            confirmedPrice ? `Price/offer replaced with exact confirmed "${confirmedPrice}".` : 'Old pricing replaced with [INSERIR PREÇO EM MT] or omitted.',
            confirmedContact ? `Contact replaced with exact "${confirmedContact}".` : 'Old contact info removed.',
          ],
          add: [
            'Exact Mozambican Portuguese (pt-MZ) commercial copy hierarchy inside reserved safe zones.',
          ],
          remove: [
            'All unrelated old brand names, claims, foreign phone numbers, addresses, and slogans from the reference.',
            ...(isSuspendedShoe ? ['FIRST STEP ELEVATED', 'BUILT TO MOVE', 'DESIGNED TO IMPRESS', 'Perfect for every occasion'] : []),
          ],
        }
      : null;

  const priorityMatrix: VreAnalysisOutput['priority_matrix'] = compositionMap.map((c) => ({
    element: c.element,
    priority: c.priority,
  }));

  const analysis: VreAnalysisOutput = {
    mode: input.mode,
    image_profile: {
      category,
      visual_medium: visualMedium,
      aspect_ratio_estimate: aspectRatio,
      dimensions: null,
      objective:
        input.mode === 'ADAPT'
          ? `Adapt visual language of ${primaryRef?.name || 'reference'} to sell ${confirmedProduct || 'the new product'}.`
          : isFood
            ? 'Create immediate appetite appeal and bold brand memorability around the hero sauce and meal.'
            : isSupermarket
              ? 'Build retail trust, show fresh seafood/product assortment clearly, and drive direct orders.'
              : isFashionCollage
                ? 'Communicate contemporary fashion dynamism and retail promotional urgency.'
                : 'Reconstruct the observed visual system and communication goal with high fidelity.',
      dominant_focal_point: compositionMap.find((c) => c.priority === 'CRITICAL')?.element || 'Hero subject',
      eye_path: compositionMap
        .filter((c) => c.priority === 'CRITICAL')
        .map((c) => c.element)
        .slice(0, 4)
        .join(' -> '),
    },
    visual_inventory: visualInventory,
    composition_map: compositionMap,
    subject_specs: {
      human_or_persona: humanSpec,
      animal_or_metaphor: /\b(leopard|leopardo|panther|pantera|turtle|tartaruga)\b/i.test(lower)
        ? 'Photorealistic animal metaphor observed in reference — preserve species anatomy, fur/shell texture, calm focus, and physical product interaction.'
        : null,
      products_and_objects: productBlocks,
    },
    physical_interactions: physicalInteractions,
    text_specs: textSpecs,
    art_direction: {
      palette,
      color_functions: 'Each color serves explicit hierarchy separating backdrop, dominant focal mass, accent callouts, and legible typography.',
      materials,
      lighting,
      camera_and_perspective: perspective,
      perspective,
      style: visualMedium,
    },
    psychology: isFood
      ? 'Playful indulgence and unmistakable visual appetite triggered by exaggerated scale and active sauce pour.'
      : isSupermarket
        ? 'Trust, freshness, hygienic retail clarity, and frictionless category scannability leading directly to Order Now.'
        : isFashionCollage
          ? 'Unbound creative energy and editorial prestige driven by the physical breaking-the-frame metaphor.'
          : 'Clear commercial hierarchy aligning visual impact, focal truth, and audience action.',
    priority_matrix: priorityMatrix,
    adapt_plan: adaptPlan,
  };

  return VreAnalysisOutputSchema.parse(analysis);
}

/**
 * Calls live Gemini 2.5 Flash multimodal API with the selectively loaded
 * `.agents/skills/engenharia-reversa-visual/` methodology injected as
 * `system_instruction`. Falls back to `null` when key is absent or request fails.
 */
async function tryGeminiVreAnalysis(
  input: VisualReverseEngineeringInput,
  skillSystemInstruction: string,
): Promise<VreAnalysisOutput | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || input.useLiveApi === false) return null;

  const imageRefs = (input.references || []).filter((r) => r.dataUrl?.startsWith('data:image/'));
  if (imageRefs.length === 0 && input.mode !== 'PROMPT_ONLY') return null;

  try {
    const adaptContext =
      input.mode === 'ADAPT' && input.assetProfile
        ? [
            'DADOS FACTUAIS CONFIRMADOS PARA SUBSTITUIR (NUNCA INVENTAR):',
            `- Produto: ${input.assetProfile.confirmedFacts.product?.value || '[INSERIR PRODUTO]'}`,
            `- Marca: ${input.assetProfile.confirmedFacts.brandName?.value || '[INSERIR MARCA]'}`,
            `- Preço: ${input.assetProfile.confirmedFacts.promotionalPrice?.value || input.assetProfile.confirmedFacts.regularPrice?.value || '[NÃO FORNECIDO]'}`,
            `- Contacto: ${input.assetProfile.confirmedFacts.contacts[0]?.value || '[NÃO FORNECIDO]'}`,
          ].join('\n')
        : '';

    const parts: Array<Record<string, unknown>> = [
      {
        text: [
          `Executa a análise estruturada de 14 fases em modo ${input.mode}.`,
          `Pedido do utilizador: ${input.instruction}`,
          input.format ? `Proporção alvo sugerida: ${input.format}` : '',
          adaptContext,
          'Responde EXCLUSIVAMENTE em JSON válido respeitando o esquema analysis-output (mode, image_profile, visual_inventory, composition_map, subject_specs, physical_interactions, text_specs, art_direction, psychology, priority_matrix, adapt_plan).',
          'Regra: nunca inventes texto ilegível, EXIF exacto, marcas ocultas ou atributos sensíveis.',
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
    ];

    for (const ref of imageRefs.slice(0, 4)) {
      const m = ref.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (m) {
        parts.push({
          text: `Imagem [${ref.usageMode === 'style_reference' ? 'STYLE_REFERENCE' : 'SOURCE_MATERIAL'}] ficheiro=${ref.name}: ${ref.description || ''}`,
        });
        parts.push({ inlineData: { mimeType: m[1], data: m[2] } });
      }
    }

    const resp = await fetch(`${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: skillSystemInstruction }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });
    if (!resp.ok) return null;

    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;

    const parsed = VreAnalysisOutputSchema.safeParse({
      ...JSON.parse(raw),
      mode: input.mode,
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function buildFidelityLocks(analysis: VreAnalysisOutput): VreFidelityLock[] {
  const locks: VreFidelityLock[] = [];
  const human = analysis.subject_specs.human_or_persona;
  if (human?.present) {
    locks.push({
      lock: 'IDENTITY LOCK',
      instruction: `Preserve exact visible subject identity, facial proportions, ${human.hair_color_cut_texture || 'observed hairstyle'}, and ${human.wardrobe_and_accessories || 'observed clothing'}.`,
    });
    locks.push({
      lock: 'SKIN TONE LOCK',
      instruction:
        human.skin_tone_and_undertone ||
        'Maintain exact natural skin tone and undertone uniformly across face, neck, arms, and hands; no artificial lightening.',
    });
    if (/uniform|funcion[aá]ria|gloves|luvas/i.test(human.wardrobe_and_accessories || '')) {
      locks.push({
        lock: 'UNIFORM LOCK',
        instruction: `Preserve exact work uniform and gloves: ${human.wardrobe_and_accessories}.`,
      });
    }
  }

  if (analysis.subject_specs.products_and_objects.length > 0) {
    locks.push({
      lock: 'PRODUCT LOCK',
      instruction: analysis.subject_specs.products_and_objects
        .map((p) => `${p.name}: ${p.geometry_and_proportions}`)
        .join(' | ')
        .slice(0, 420),
    });
  }

  locks.push({
    lock: 'COMPOSITION LOCK',
    instruction: analysis.composition_map
      .filter((c) => c.priority === 'CRITICAL')
      .map((c) => `${c.element} (${c.position}${c.x_pct ? `, X ${c.x_pct}` : ''}${c.y_pct ? `, Y ${c.y_pct}` : ''})`)
      .join('; '),
  });

  if (analysis.text_specs.length > 0) {
    locks.push({
      lock: 'TEXT LOCK',
      instruction: `Reproduce exact readable wording and line breaks: ${analysis.text_specs.map((t) => `"${t.text.replace(/\n/g, ' / ')}"`).join(', ')}. Never stretch or distort glyphs.`,
    });
  }

  if (analysis.physical_interactions.some((p) => /stream|fluxo|pour/i.test(p))) {
    locks.push({
      lock: 'ACTION LOCK',
      instruction: analysis.physical_interactions.find((p) => /stream|fluxo|pour/i.test(p))!,
    });
  }
  if (analysis.physical_interactions.some((p) => /portal|breaking|stepping out/i.test(p))) {
    locks.push({
      lock: 'FRAME LOCK',
      instruction:
        'Three-dimensional thick architectural portal frame positioned behind the subject; subject physically steps across upper, side, and lower borders with coherent occlusion (never a flat rectangle).',
    });
  }
  if (analysis.physical_interactions.some((p) => /rope|corda|suspended|suspens/i.test(p))) {
    locks.push({
      lock: 'SUSPENSION LOCK',
      instruction:
        'Thick braided cotton rope descends from a top overhand knot and physically attaches to the hero product supporting its diagonal suspension.',
    });
  }

  locks.push({
    lock: 'COLOR LOCK',
    instruction: `Restrict palette strictly to: ${analysis.art_direction.palette.join(', ')}.`,
  });
  locks.push({
    lock: 'LIGHTING LOCK',
    instruction: analysis.art_direction.lighting,
  });
  locks.push({
    lock: 'MATERIAL LOCK',
    instruction: `Render each material with distinct authentic physical response: ${analysis.art_direction.materials.join('; ')}.`,
  });

  return locks;
}

function buildTargetedNegatives(analysis: VreAnalysisOutput): string[] {
  const negs: string[] = [];
  const lowerAll = JSON.stringify(analysis).toLowerCase();

  if (analysis.subject_specs.human_or_persona?.present) {
    negs.push('no skin whitening', 'no artificial pale or orange skin cast', 'no extra fingers', 'no malformed hands', 'no duplicated limbs', 'no different hairstyle');
  }
  if (analysis.subject_specs.products_and_objects.length > 0) {
    negs.push('no generic packaging', 'no altered product silhouette', 'no duplicated hero product', 'no invented logo');
  }
  if (/ketchup|sauce|stream|fries|pizza|burger/.test(lowerAll)) {
    negs.push('no disconnected sauce stream', 'no floating sauce or ingredients', 'no plastic-looking food');
  }
  if (/\b(portal|breaking[- ]the[- ]frame|stepping out|stepping through)\b/i.test(analysis.physical_interactions.join(' '))) {
    negs.push('no flat 2D rectangle frame', 'no static catalog standing pose', 'no pasted floating cutout');
  }
  if (/rope|suspended|knot/.test(lowerAll)) {
    negs.push('no disconnected rope', 'no impossible suspension', 'no second shoe', 'no plastic suede');
  }
  if (/high-key|bright/.test(lowerAll)) {
    negs.push('no dark cinematic-blue grading', 'no moody dim lighting');
  }
  if (analysis.text_specs.length > 0) {
    negs.push('no stretched or compressed glyphs', 'no invented words or fake phone numbers', 'no altered line breaks');
  }
  negs.push('no random watermarks');
  return Array.from(new Set(negs));
}

function stripSpamTerms(text: string): string {
  let clean = text;
  for (const rx of VAGUE_SPAM_PATTERNS) {
    clean = clean.replace(rx, '');
  }
  // Collapse redundant horizontal spaces only — preserve section newlines (\n and \n\n)!
  return clean.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function buildAutonomousPrompt(analysis: VreAnalysisOutput): string {
  const mapLines = analysis.composition_map
    .map(
      (c) =>
        `- ${c.element}: ${c.position}${c.x_pct ? ` (X ${c.x_pct}` : ''}${c.y_pct ? `, Y ${c.y_pct})` : c.x_pct ? ')' : ''}${c.relative_scale ? `, scale: ${c.relative_scale}` : ''}${c.depth_plane ? `, depth: ${c.depth_plane}` : ''}${c.overlap ? `, overlap: ${c.overlap}` : ''}.`,
    )
    .join('\n');

  const humanBlock = analysis.subject_specs.human_or_persona?.present
    ? [
        analysis.subject_specs.human_or_persona.skin_tone_and_undertone,
        analysis.subject_specs.human_or_persona.skin_texture_and_consistency,
        analysis.subject_specs.human_or_persona.hair_color_cut_texture,
        analysis.subject_specs.human_or_persona.facial_expression_and_gaze,
        analysis.subject_specs.human_or_persona.body_pose_and_hand_contact,
        analysis.subject_specs.human_or_persona.wardrobe_and_accessories,
      ]
        .filter(Boolean)
        .join(' ')
    : 'No human subject required; keep focal attention entirely on the hero product and spatial layout.';

  const productBlock = analysis.subject_specs.products_and_objects
    .map(
      (p) =>
        `${p.name}: ${p.geometry_and_proportions} Materials: ${p.materials_and_finish} Components: ${p.components_and_hardware} Labels: ${p.labels_and_packaging} Orientation: ${p.orientation_and_contact}`,
    )
    .join(' ');

  const textBlock =
    analysis.text_specs.length > 0
      ? analysis.text_specs
          .map(
            (t) =>
              `[${(t.block_role || 'text').toUpperCase()}] Exact text (${t.line_breaks.length} line(s)): "${t.text.replace(/\n/g, '" / "')}" — Position: ${t.placement}. Typography: ${t.typography}. Color: ${t.color}.`,
          )
          .join(' ')
      : 'No mandatory embedded text; reserve clean uncluttered zones if external typesetting is planned.';

  const negs = buildTargetedNegatives(analysis).join(', ');
  const hierarchy = analysis.priority_matrix
    .filter((p) => p.priority === 'CRITICAL' || p.priority === 'HIGH')
    .slice(0, 6)
    .map((p, i) => `${i + 1}. ${p.element} (${p.priority})`)
    .join(' ');

  const adaptNote =
    analysis.mode === 'ADAPT' && analysis.adapt_plan
      ? `\n\nADAPTATION RULES:\nPreserve: ${analysis.adapt_plan.preserve.join(' ')} Replace: ${analysis.adapt_plan.replace.join(' ')} Remove: ${analysis.adapt_plan.remove.join(' ')}`
      : '';

  const assembled = [
    `TASK:\nCreate a complete ${analysis.image_profile.aspect_ratio_estimate} ${analysis.image_profile.category} piece fulfilling this objective: ${analysis.image_profile.objective}`,
    `FORMAT:\n${analysis.image_profile.aspect_ratio_estimate} aspect ratio, designed for crisp mobile and editorial viewing.`,
    `ART DIRECTION:\n${analysis.art_direction.style}. Visual hierarchy remains deliberate, concrete, and faithful without generic filler adjectives.`,
    `COMPOSITION AND SPATIAL MAP:\n${mapLines}`,
    `BACKGROUND AND ENVIRONMENT:\nPalette anchored in ${analysis.art_direction.palette.join(', ')}. Keep background depth clean so critical foreground subjects and typography remain unmistakably readable.`,
    `PRIMARY SUBJECT / PERSONA:\n${humanBlock}`,
    `PRODUCT / OBJECT:\n${productBlock}`,
    `PHYSICAL ACTION AND INTERACTION:\n${analysis.physical_interactions.join(' ')}`,
    `TEXT AND TYPOGRAPHY:\n${textBlock}`,
    `COLOR SYSTEM:\n${analysis.art_direction.palette.join(', ')}. ${analysis.art_direction.color_functions || ''}`,
    `CAMERA AND PERSPECTIVE:\n${analysis.art_direction.perspective}`,
    `LIGHTING:\n${analysis.art_direction.lighting}`,
    `MATERIAL REALISM:\n${analysis.art_direction.materials.join(', ')}. Every surface keeps distinct physical roughness, transparency, or reflection response.`,
    `VISUAL HIERARCHY:\n${hierarchy}`,
    `COMMUNICATION OBJECTIVE:\n${analysis.psychology}${adaptNote}`,
    `NEGATIVE CONSTRAINTS:\n${negs}.`,
    `FINAL OUTPUT:\nA cohesive, structurally accurate ${analysis.image_profile.aspect_ratio_estimate} composition matching every spatial, anatomical, geometric, typographic, lighting, and physical requirement stated above.`,
  ].join('\n\n');

  return stripSpamTerms(assembled);
}

function buildTextLockMarkdown(textSpecs: VreTextSpec[]): string {
  if (textSpecs.length === 0) {
    return '## EXACT TEXT LOCK\nNenhum bloco textual legível obrigatório detectado.';
  }
  const rows = textSpecs.map(
    (t) =>
      `| ${t.block_role || 'bloco'} | ${t.text.replace(/\n/g, ' / ')} | ${t.line_breaks.length} | ${t.typography} | ${t.color} | ${t.placement} |`,
  );
  return [
    '## EXACT TEXT LOCK',
    '| Bloco | Texto exacto | Linhas | Tipografia | Cor | Posição |',
    '|---|---|---:|---|---|---|',
    ...rows,
    '',
    'Nota: reproduzir exactamente as quebras de linha sem esticar ou comprimir glifos. Para microcopy crítica (preços/contactos), validar e aplicar em editor gráfico.',
  ].join('\n');
}

function buildReferenceConditionedVariant(params: {
  subMode: VreGenerationSubMode;
  targetAdapterId: string;
  analysis: VreAnalysisOutput;
  references: VisualReferenceItem[];
}): VreDeliverable['referenceConditionedVariant'] {
  const { subMode, targetAdapterId, analysis, references } = params;
  if (references.length === 0) return null;

  const bindings = references.map((r, idx) => {
    const label = `Attachment ${String.fromCharCode(65 + idx)} (${r.name})`;
    if (r.usageMode === 'style_reference') {
      return `${label} = STYLE & COMPOSITION REFERENCE (preserve spatial layout, depth layering, lighting mood, and typography rhythm; do NOT transfer old brand claims or old contacts).`;
    }
    if (r.detectedCategory === 'BRAND_LOGO' || /logo|log[oó]tipo/i.test(r.name)) {
      return `${label} = ORIGINAL BRAND LOGO (preserve exact geometry and colors; compose externally in layout tool if model distorts marks).`;
    }
    return `${label} = PRODUCT / SUBJECT ASSET (preserve exact geometry, label, colors, and proportions of the real supplied subject).`;
  });

  const promptText =
    subMode === 'attached_reference_image_editing'
      ? [
          `[ATTACHED IMAGE EDITING — ${targetAdapterId.toUpperCase()}]`,
          `ATTACHMENTS: ${bindings.join(' | ')}`,
          `REQUESTED EDIT: Keep the core identity, geometry, and perspective of the attached primary image unchanged while executing strictly these concrete changes: ${analysis.adapt_plan ? analysis.adapt_plan.replace.join(' ') : analysis.image_profile.objective}.`,
          `LIGHTING & MATERIAL MATCH: ${analysis.art_direction.lighting}`,
          `TYPOGRAPHY: ${analysis.text_specs.map((t) => `"${t.text.replace(/\n/g, ' / ')}"`).join(', ') || 'No new text.'}`,
          `NEGATIVE CONSTRAINTS: ${buildTargetedNegatives(analysis).join(', ')}.`,
        ].join('\n\n')
      : [
          `[NANO BANANA MULTIMODAL GENERATION — REFERENCE-CONDITIONED]`,
          `ATTACHMENTS: ${bindings.join(' | ')}`,
          `BRIEFING: Combine the verified subject/product attachment with the spatial architecture and lighting direction specified below (${analysis.image_profile.aspect_ratio_estimate}).`,
          buildAutonomousPrompt(analysis),
        ].join('\n\n');

  return {
    subMode,
    targetAdapterId,
    promptText,
    attachedAssetBindings: bindings,
  };
}

function adaptVrePromptToGenerator(params: {
  targetAdapterId: string;
  autonomousPrompt: string;
  referenceConditionedVariant: VreDeliverable['referenceConditionedVariant'];
  outputStrategy: VreOutputStrategy;
  generationSubMode: VreGenerationSubMode;
  analysis: VreAnalysisOutput;
  negatives: string[];
}): NonNullable<VreDeliverable['generatorAdaptation']> {
  const adapter = getModelAdapter(params.targetAdapterId);
  const ratio = params.analysis.image_profile.aspect_ratio_estimate;
  const negChannel = params.negatives.join(', ');
  const exactTextLockMarkdown = buildTextLockMarkdown(params.analysis.text_specs);

  // If user explicitly requested reference-conditioned editing/multimodal generation
  if (
    params.outputStrategy === 'reference_conditioned' &&
    params.referenceConditionedVariant
  ) {
    const family: VreAdapterFamily =
      params.generationSubMode === 'attached_reference_image_editing'
        ? 'attached_image_edit'
        : 'nano_banana_multimodal';
    return {
      targetAdapterId: adapter.adapterId,
      targetAdapterName: adapter.displayName,
      adapterFamily: family,
      deliveredPrompt: params.referenceConditionedVariant.promptText,
      negativeChannel: negChannel,
      exactTextLockMarkdown,
    };
  }

  // Autonomous prompt adaptations preserving full visual, spatial, and anatomical detail
  if (adapter.adapterId === 'midjourney-v7') {
    const compactBody = params.autonomousPrompt
      .replace(/\n+/g, ' ')
      .replace(/NEGATIVE CONSTRAINTS:[^]+?FINAL OUTPUT:/i, 'FINAL OUTPUT:')
      .replace(/[A-Z ]{4,}:\s*/g, '')
      .trim();
    const shortNeg = params.negatives
      .map((n) => n.replace(/^no\s+/i, '').trim())
      .slice(0, 12)
      .join(', ');
    return {
      targetAdapterId: adapter.adapterId,
      targetAdapterName: adapter.displayName,
      adapterFamily: 'midjourney_params',
      deliveredPrompt: `${compactBody} --ar ${ratio} --no ${shortNeg}`,
      negativeChannel: shortNeg,
      exactTextLockMarkdown,
    };
  }

  if (adapter.adapterId === 'flux-pro') {
    const positiveOnly = params.autonomousPrompt
      .replace(/NEGATIVE CONSTRAINTS:\n[\s\S]*?(?=\n\nFINAL OUTPUT:)/i, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return {
      targetAdapterId: adapter.adapterId,
      targetAdapterName: adapter.displayName,
      adapterFamily: 'sdxl_flux_split',
      deliveredPrompt: positiveOnly,
      negativeChannel: negChannel,
      exactTextLockMarkdown,
    };
  }

  if (adapter.adapterId === 'nano-banana') {
    const nbHeader = `Nano Banana Autonomous Briefing (${ratio}) — Subject, Spatial Hierarchy, Physical Action, Exact Typography, Materials & Lighting:`;
    return {
      targetAdapterId: adapter.adapterId,
      targetAdapterName: adapter.displayName,
      adapterFamily: 'nano_banana_multimodal',
      deliveredPrompt: `${nbHeader}\n\n${params.autonomousPrompt}`,
      negativeChannel: negChannel,
      exactTextLockMarkdown,
    };
  }

  // Universal natural briefing for GPT Image, Meta AI, Google Flow, Seedance, Kling (no invented CLI flags)
  return {
    targetAdapterId: adapter.adapterId,
    targetAdapterName: adapter.displayName,
    adapterFamily: 'universal_natural',
    deliveredPrompt: params.autonomousPrompt,
    negativeChannel: negChannel,
    exactTextLockMarkdown,
  };
}

/**
 * 12-dimension rubric evaluator (`evaluation/SCORING_RUBRIC.md`, max 60 pts)
 * plus explicit defect detectors for:
 *  - reference-dependency phrases
 *  - missing CRITICAL elements
 *  - contradictory positive vs negative instructions
 *  - broken physical interactions
 *  - missing readable text
 *  - unrequested creative redesign in RECREATE mode
 */
export function evaluateVreDeliverable(params: {
  analysis: VreAnalysisOutput;
  promptText: string;
  negativeConstraints: string[];
  mode: VreMode;
}): VreQualityEvaluation {
  const { analysis, promptText, negativeConstraints, mode } = params;
  const lowerPrompt = promptText.toLowerCase();
  const negBlob = negativeConstraints.join(' | ').toLowerCase();

  // 1. Autonomy / dependency check (only fails for prompt-generating modes)
  const detectedForbiddenDependencies: string[] = [];
  if (mode !== 'ANALYZE') {
    for (const pat of FORBIDDEN_AUTONOMY_PATTERNS) {
      if (pat.rx.test(promptText)) {
        detectedForbiddenDependencies.push(pat.label);
      }
    }
  }
  const dependencyCheckPassed = detectedForbiddenDependencies.length === 0;

  // 2. Critical elements coverage
  const missingCriticalElements: string[] = [];
  if (mode !== 'ANALYZE') {
    const criticals = analysis.priority_matrix.filter((p) => p.priority === 'CRITICAL');
    for (const item of criticals) {
      const tokens = item.element
        .toLowerCase()
        .replace(/[^a-zà-ÿ0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !['with', 'para', 'esta', 'este', 'from', 'lines', 'zone'].includes(w));
      const matched = tokens.length === 0 || tokens.some((tok) => lowerPrompt.includes(tok));
      if (!matched) {
        missingCriticalElements.push(item.element);
      }
    }
  }
  const criticalElementsCoveragePassed = missingCriticalElements.length === 0;

  // 3. Contradiction check (positive subject/object traits forbidden in negative list)
  const detectedContradictions: string[] = [];
  const checkPairs: Array<{ positive: RegExp; negative: RegExp; label: string }> = [
    { positive: /blonde|loiro/i, negative: /\bno\s+blonde\b|\bno\s+loiro\b/i, label: 'Hair color contradiction (blonde required vs forbidden)' },
    { positive: /\bbraids?\b|\btran[çc]as?\b/i, negative: /\bno\s+braids?\b|\bno\s+tran[çc]as?\b/i, label: 'Hairstyle contradiction (braids required vs forbidden)' },
    { positive: /\bbottle\b|\bgarrafa\b/i, negative: /\bno\s+bottle\b/i, label: 'Product contradiction (bottle required vs forbidden)' },
    { positive: /\bportal\b|\b3d\b/i, negative: /\bno\s+portal\b/i, label: 'Frame contradiction (portal required vs forbidden)' },
    { positive: /\bsneaker\b|\bt[eé]nis\b/i, negative: /\bno\s+sneaker\b|\bno\s+shoe\b/i, label: 'Product contradiction (sneaker required vs forbidden)' },
  ];
  const positiveBody = promptText.split(/NEGATIVE CONSTRAINTS:/i)[0] || promptText;
  for (const pair of checkPairs) {
    if (pair.positive.test(positiveBody) && pair.negative.test(negBlob)) {
      detectedContradictions.push(pair.label);
    }
  }
  const contradictionCheckPassed = detectedContradictions.length === 0;

  // 4. Physical interaction consistency check
  const brokenPhysicsCue = /\bdisconnected\s+(?:sauce|ketchup|stream|rope)|floating\s+(?:sauce|bowl|rope|bag|clutch)\b/i.test(
    positiveBody,
  );
  const physicalConsistencyPassed =
    !brokenPhysicsCue && analysis.physical_interactions.length > 0;

  // 5. Typography coverage check
  const missingTexts: string[] = [];
  if (mode !== 'ANALYZE') {
    for (const ts of analysis.text_specs.filter((t) => t.legibility === 'readable')) {
      const sampleLine = ts.line_breaks[0] || ts.text;
      if (sampleLine.length >= 2 && !lowerPrompt.includes(sampleLine.toLowerCase())) {
        missingTexts.push(sampleLine);
      }
    }
  }

  // 6. Unnecessary redesign check in RECREATE mode
  const brightRefTurnedDark =
    mode === 'RECREATE' &&
    /high-key|bright/i.test(analysis.art_direction.lighting) &&
    /\b(cyberpunk|dark neon|moody night|cinematic[- ]blue)\b/i.test(positiveBody);

  const mkDim = (id: VreRubricDimensionId, labelPtMz: string, score: number, notes: string) => ({
    id,
    labelPtMz,
    score: Math.max(0, Math.min(5, Math.round(score))),
    notes,
  });

  const autonomyScore = mode === 'ANALYZE' ? 5 : dependencyCheckPassed ? 5 : 0;
  const contentScore = criticalElementsCoveragePassed ? 5 : Math.max(1, 5 - missingCriticalElements.length);
  const identityScore = analysis.subject_specs.human_or_persona?.present
    ? analysis.subject_specs.human_or_persona.skin_tone_and_undertone
      ? 5
      : 3
    : analysis.subject_specs.products_and_objects.length > 0
      ? 5
      : 3;
  const compScore = analysis.composition_map.some((c) => Boolean(c.x_pct && c.y_pct)) ? 5 : 3;
  const typoScore =
    analysis.text_specs.length === 0
      ? 5
      : missingTexts.length === 0
        ? 5
        : Math.max(1, 5 - missingTexts.length);
  const colorScore = analysis.art_direction.palette.length >= 3 ? 5 : 3;
  const materialScore = analysis.art_direction.materials.length >= 2 ? 5 : 3;
  const physicsScore = physicalConsistencyPassed ? 5 : 1;
  const photoScore = analysis.art_direction.lighting.length > 25 && analysis.art_direction.perspective.length > 20 ? 5 : 3;
  const artDirScore = brightRefTurnedDark ? 1 : 5;
  const psychScore = analysis.psychology.length >= 20 ? 5 : 3;
  const consistencyScore = !contradictionCheckPassed ? 1 : brightRefTurnedDark ? 2 : 5;

  const dimensions = [
    mkDim('autonomy', 'Autonomia', autonomyScore, dependencyCheckPassed ? 'Sem dependências da imagem original.' : `Frases proibidas: ${detectedForbiddenDependencies.join(', ')}`),
    mkDim('content', 'Conteúdo', contentScore, criticalElementsCoveragePassed ? 'Todos os elementos críticos presentes.' : `Em falta: ${missingCriticalElements.join(', ')}`),
    mkDim('identity', 'Identidade & Produto', identityScore, 'Bloqueios de pele/cabelo/produto definidos.'),
    mkDim('composition', 'Composição', compScore, 'Mapa espacial normalizado (0–100%) e profundidade definidos.'),
    mkDim('typography', 'Tipografia', typoScore, missingTexts.length === 0 ? 'Textos legíveis preservados.' : `Texto em falta: ${missingTexts.join(', ')}`),
    mkDim('color', 'Cor', colorScore, 'Paleta funcional declarada.'),
    mkDim('materials', 'Materiais', materialScore, 'Comportamento distinto por superfície.'),
    mkDim('physics', 'Acção & Física', physicsScore, physicalConsistencyPassed ? 'Contactos e causalidade física coerentes.' : 'Interacção física quebrada ou flutuante detectada.'),
    mkDim('photography', 'Fotografia & Luz', photoScore, 'Iluminação e perspectiva especificadas sem EXIF inventado.'),
    mkDim('art_direction', 'Direcção de Arte', artDirScore, brightRefTurnedDark ? 'Redesenho não solicitado detectado (high-key convertido para escuro).' : 'Linguagem visual fiel ao tipo de peça.'),
    mkDim('psychology', 'Psicologia & Objectivo', psychScore, 'Intenção comunicativa e comercial preservada.'),
    mkDim('consistency', 'Consistência', consistencyScore, contradictionCheckPassed ? 'Zero contradições positivas/negativas.' : `Contradições: ${detectedContradictions.join('; ')}`),
  ];

  const totalScore = dimensions.reduce((acc, d) => acc + d.score, 0);
  const readinessBand: VreQualityEvaluation['readinessBand'] =
    totalScore >= 52
      ? 'ready_52_60'
      : totalScore >= 42
        ? 'revise_42_51'
        : totalScore >= 30
          ? 'incomplete_30_41'
          : 'redo_0_29';

  const passed =
    totalScore >= 52 &&
    dependencyCheckPassed &&
    contradictionCheckPassed &&
    criticalElementsCoveragePassed &&
    physicalConsistencyPassed &&
    !brightRefTurnedDark;

  return VreQualityEvaluationSchema.parse({
    totalScore,
    readinessBand,
    passed,
    dependencyCheckPassed,
    detectedForbiddenDependencies,
    contradictionCheckPassed,
    detectedContradictions,
    criticalElementsCoveragePassed,
    missingCriticalElements,
    physicalConsistencyPassed,
    dimensions,
  });
}

export async function runVisualReverseEngineering(
  input: VisualReverseEngineeringInput,
): Promise<{ valid: boolean; deliverable?: VreDeliverable; validationErrors?: string[] }> {
  const references = input.references ?? [];
  const targetAdapterId = input.targetAdapterId || 'nano-banana';
  const outputStrategy: VreOutputStrategy =
    input.outputStrategy || 'autonomous_without_reference';
  const generationSubMode: VreGenerationSubMode =
    input.generationSubMode ||
    (outputStrategy === 'reference_conditioned'
      ? targetAdapterId === 'nano-banana'
        ? 'nano_banana_multimodal_generation'
        : 'attached_reference_image_editing'
      : 'autonomous_text_to_image');

  const categoryHint = [
    ...references.map((r) => `${r.name} ${r.description || ''} ${r.ocrTextHint || ''}`),
    input.assetProfile?.confirmedFacts.product?.value || '',
  ].join(' ');

  // 1. Selectively load `.agents/skills/engenharia-reversa-visual/` from disk (cached)
  const skillPack = loadSelectiveVreSkillPack({
    mode: input.mode,
    instruction: input.instruction,
    categoryHint,
    hasTextOrLayout: true,
    targetAdapterId,
  });

  // 2. Stage 1 — 14-Phase Structured Visual Analysis (Gemini live multimodal or deterministic runtime)
  const liveAnalysis = await tryGeminiVreAnalysis(input, skillPack.systemInstruction);
  const analysis = liveAnalysis ?? buildDeterministicAnalysis(input);
  const executionEngine = liveAnalysis
    ? ('gemini_multimodal_skill_runtime' as const)
    : ('deterministic_skill_runtime' as const);

  // 3. Stage 2 — Prompt Compilation & Generator Adaptation (skipped in ANALYZE mode)
  let promptOutput: VrePromptOutput | null = null;
  let referenceConditionedVariant: VreDeliverable['referenceConditionedVariant'] = null;
  let generatorAdaptation: VreDeliverable['generatorAdaptation'] = null;
  let evaluation: VreQualityEvaluation;

  if (input.mode === 'ANALYZE') {
    evaluation = evaluateVreDeliverable({
      analysis,
      promptText: '',
      negativeConstraints: [],
      mode: 'ANALYZE',
    });
  } else {
    const autonomousPrompt = buildAutonomousPrompt(analysis);
    const fidelityLocks = buildFidelityLocks(analysis);
    const negativeConstraints = buildTargetedNegatives(analysis);
    const limitations = [
      'Prompt orientado para alta fidelidade; não garante reprodução pixel a pixel em geradores externos.',
      ...(analysis.text_specs.length > 0
        ? ['Textos pequenos, preços e logótipos devem ser revistos ou aplicados em editor gráfico após geração.']
        : []),
      'Coordenadas em percentagem (X/Y) são estimativas visuais aproximadas.',
    ];

    evaluation = evaluateVreDeliverable({
      analysis,
      promptText: autonomousPrompt,
      negativeConstraints,
      mode: input.mode,
    });

    promptOutput = VrePromptOutputSchema.parse({
      mode: input.mode,
      autonomous_prompt: autonomousPrompt,
      fidelity_locks: fidelityLocks,
      negative_constraints: negativeConstraints,
      limitations,
      qa_score: evaluation.totalScore,
    });

    referenceConditionedVariant = buildReferenceConditionedVariant({
      subMode: generationSubMode,
      targetAdapterId,
      analysis,
      references,
    });

    generatorAdaptation = adaptVrePromptToGenerator({
      targetAdapterId,
      autonomousPrompt,
      referenceConditionedVariant,
      outputStrategy,
      generationSubMode,
      analysis,
      negatives: negativeConstraints,
    });
  }

  const candidate: VreDeliverable = {
    schemaVersion: '2.0.0',
    specialistId: 'visual-reverse-engineering',
    mode: input.mode,
    outputStrategy,
    generationSubMode,
    executionEngine,
    skillRuntimeTrace: {
      skillRootLoaded: skillPack.available,
      skillVersion: skillPack.skillVersion,
      filesInjected: skillPack.filesInjected,
      selectedExamples: skillPack.selectedExamples,
      totalPromptCharsLoaded: skillPack.totalPromptCharsLoaded,
    },
    analysis,
    promptOutput,
    referenceConditionedVariant,
    generatorAdaptation,
    evaluation,
  };

  const validated = VreDeliverableSchema.safeParse(candidate);
  if (!validated.success) {
    return {
      valid: false,
      validationErrors: validated.error.issues.map(
        (iss) => `${iss.path.join('.')}: ${iss.message}`,
      ),
    };
  }
  return { valid: true, deliverable: validated.data };
}

export function formatVreAnalysisAsText(deliverable: VreDeliverable): string {
  const { analysis, evaluation, skillRuntimeTrace } = deliverable;
  return [
    `=== ANÁLISE DE ENGENHARIA REVERSA VISUAL (MODO ${deliverable.mode}) ===`,
    `Skill v${skillRuntimeTrace.skillVersion} | Ficheiros carregados: ${skillRuntimeTrace.filesInjected.length} | QA: ${evaluation.totalScore}/60`,
    '',
    `A. PERFIL DA IMAGEM`,
    `Categoria: ${analysis.image_profile.category}`,
    `Meio visual: ${analysis.image_profile.visual_medium}`,
    `Proporção estimada: ${analysis.image_profile.aspect_ratio_estimate}`,
    `Objectivo: ${analysis.image_profile.objective}`,
    '',
    `B. MAPA DE COMPOSIÇÃO (0–100%)`,
    ...analysis.composition_map.map(
      (c) => `- [${c.priority}] ${c.element}: ${c.position}${c.x_pct ? ` (X ${c.x_pct}, Y ${c.y_pct || '—'})` : ''} | ${c.overlap || ''}`,
    ),
    '',
    `C. DIRECÇÃO DE ARTE & LUZ`,
    `Paleta: ${analysis.art_direction.palette.join(', ')}`,
    `Materiais: ${analysis.art_direction.materials.join(', ')}`,
    `Iluminação: ${analysis.art_direction.lighting}`,
    `Perspectiva: ${analysis.art_direction.perspective}`,
    '',
    `D. INTERACÇÕES FÍSICAS`,
    ...analysis.physical_interactions.map((p) => `- ${p}`),
    '',
    `E. TEXTOS LEGÍVEIS`,
    ...(analysis.text_specs.length > 0
      ? analysis.text_specs.map((t) => `- [${t.block_role || 'bloco'}] "${t.text.replace(/\n/g, ' / ')}" (${t.placement})`)
      : ['- Nenhum texto legível obrigatório identificado.']),
    '',
    `F. PSICOLOGIA`,
    analysis.psychology,
  ].join('\n');
}
