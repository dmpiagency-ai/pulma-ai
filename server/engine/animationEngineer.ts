import {
  AnimationDeliverableSchema,
  type AnimationBeat,
  type AnimationContinuityLock,
  type AnimationDeliverable,
  type AnimationMedium,
  type AnimationPromptAudit,
  type AnimationWorkMode,
} from '../../src/schemas/animationEngineeringSchema';
import type { VerifiedAssetProfile } from '../../src/schemas/assetIntelligenceSchema';
import type { AspectRatioOption, VisualReferenceItem } from '../../src/types/pulma';
import {
  collectMediaPartsFromReferences,
  getGeminiRuntimeStatus,
  invokeGeminiStructured,
  throwIfLiveGeminiFailed,
} from './geminiRuntime';
import { loadAnimationSkillPack } from './knowledge/skillRegistryLoader';
import { getModelAdapter } from './adapters/modelAdapterRegistry';

export interface AnimationEngineerInput {
  instruction: string;
  targetAdapterId?: string;
  format?: AspectRatioOption;
  durationSec?: number;
  sceneCount?: number;
  references?: VisualReferenceItem[];
  assetProfile?: VerifiedAssetProfile;
  useLiveApi?: boolean;
}

function formatTimecode(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function detectAnimationWorkMode(params: {
  instruction: string;
  references: VisualReferenceItem[];
}): AnimationWorkMode {
  const lower = params.instruction.toLowerCase();
  const hasVideo = params.references.some((r) => r.mediaKind === 'video' || /\.(mp4|mov|webm)$/i.test(r.name));
  const hasImage = params.references.some(
    (r) => r.mediaKind === 'image' || /\.(png|jpe?g|webp)$/i.test(r.name),
  );

  if (/\b(audita(?:r)?|corrig(?:e|ir)|melhora(?:r)?|reverse\s*engineer)\b.*\bprompt\b|\bprompt\s+existente\b/i.test(lower)) {
    return 'REVERSE_ENGINEER_PROMPT';
  }
  if (hasVideo && /\b(analisa(?:r)?|decompor|avaliar)\b/i.test(lower)) {
    return 'ANALYZE_VIDEO';
  }
  if (hasVideo && /\b(adapta(?:r)?|troca(?:r)?|substitui(?:r)?)\b/i.test(lower)) {
    return 'ADAPT_VIDEO';
  }
  if (hasVideo && /\b(recria(?:r)?|reconstruir)\b/i.test(lower)) {
    return 'VIDEO_RECREATE';
  }
  if (hasImage || /\b(anima(?:r)?\s+(?:esta|a)\s+imagem|image[- ]to[- ]video)\b/i.test(lower)) {
    return 'IMAGE_TO_VIDEO';
  }
  if (/\b(prompt[_ ]only|s[oó]\s+o\s+prompt)\b/i.test(lower)) {
    return 'PROMPT_ONLY';
  }
  return 'TEXT_TO_VIDEO';
}

function detectAnimationMedium(instruction: string): AnimationMedium {
  const lower = instruction.toLowerCase();
  if (/\b(stop[- ]?motion|argila|clay|papel|paper\s*craft|quadro\s+a\s+quadro|miniatura|maquete)\b/i.test(lower)) {
    return 'stop_motion';
  }
  if (/\b(cgi|3d|unreal|ue5|path[- ]?traced|render)\b/i.test(lower)) {
    return 'cgi_3d';
  }
  if (/\b(motion\s+graphics|tipografia\s+animada|after\s+effects|shape|infogr[aá]fico|logo\s+reveal)\b/i.test(lower)) {
    return 'motion_graphics';
  }
  if (/\b(ilustra[çc][ãa]o|2d|cartoon|desenho\s+animado)\b/i.test(lower)) {
    return 'illustration_2d';
  }
  if (/\b(colagem|mixed\s+media|recorte)\b/i.test(lower)) {
    return 'mixed_media';
  }
  return 'live_action';
}

function buildPromptAudit(instruction: string): AnimationPromptAudit {
  const issues: AnimationPromptAudit['issuesDetected'] = [];
  const lower = instruction.toLowerCase();

  if (/\b(first[- ]person|pov)\b/i.test(lower) && /\b(face|rosto|portrait|retrato|smiling|sorrir)\b/i.test(lower)) {
    issues.push({
      issueType: 'POV_FACE_CONFLICT',
      description: 'Pedido combina ponto de vista subjectivo (POV) com rosto visível em plano frontal.',
      resolutionApplied: 'Definida câmara frontal estável com mão/objecto em primeiro plano para preservar a leitura do rosto.',
    });
  }
  if (/\b\d+\s*(?:storyboard\s+)?frames?\b/i.test(lower) && !/\bfps\b/i.test(lower)) {
    issues.push({
      issueType: 'BEATS_VS_FPS',
      description: 'O termo "frames" pode confundir momentos do storyboard com FPS técnico.',
      resolutionApplied: 'Convertido em beats/key moments cronometrados com timecodes explícitos.',
    });
  }
  if (/\bmorph(?:s|ing)?\b|\bmagically\s+transforms?\b|\bseamless\s+transformation\b/i.test(lower)) {
    issues.push({
      issueType: 'UNEXPLAINED_MORPH',
      description: 'Transformação sem mecanismo físico nem ordem temporal.',
      resolutionApplied: 'Estruturada em 8 passos obrigatórios: Trigger → Initiation → Propagation → Material Response → Structural Change → Color/Graphic → Resolution → Hold.',
    });
  }
  if (/\bmacro\b/i.test(lower) && /\borbit\b/i.test(lower) && /\bwhip[- ]?pan\b/i.test(lower)) {
    issues.push({
      issueType: 'CONFLICTING_CAMERA_MOVES',
      description: 'Múltiplos movimentos de câmara incompatíveis no mesmo intervalo.',
      resolutionApplied: 'Separados em beats sequenciais com eixo, origem e ponto de chegada claros.',
    });
  }
  if (!/\b\d{1,2}\s*s\b|\b\d{1,2}\s*segundos\b|\b00:\d{2}\b/i.test(lower)) {
    issues.push({
      issueType: 'MISSING_TIMECODES',
      description: 'Ausência de duração e distribuição temporal por acção.',
      resolutionApplied: 'Atribuída timeline contínua de 00:00 até à duração final com hold legível para produto/texto.',
    });
  }

  return {
    originalIntent: instruction.slice(0, 260),
    strengths: ['Conceito criativo base preservado na reescrita executável.'],
    issuesDetected: issues,
  };
}

export async function runAnimationEngineer(
  input: AnimationEngineerInput,
): Promise<AnimationDeliverable> {
  const references = input.references ?? [];
  const adapter = getModelAdapter(input.targetAdapterId || 'google-flow-veo');
  const format: AspectRatioOption = input.format || (adapter.supportedRatios.includes('9:16') ? '9:16' : '16:9');
  const mode = detectAnimationWorkMode({ instruction: input.instruction, references });
  const medium = detectAnimationMedium(input.instruction);
  const requestedDuration = input.durationSec ?? (adapter.maxDurationSec ? Math.min(8, adapter.maxDurationSec) : 8);
  const durationSec = Math.max(4, Math.min(30, requestedDuration));
  const skillPack = loadAnimationSkillPack(mode);
  const geminiStatus = getGeminiRuntimeStatus();

  // Execute live Gemini multimodal call via central Interactions API when configured.
  // Propagates explicit GeminiRuntimeError on failure (never silently falls back).
  if (geminiStatus.configured && input.useLiveApi !== false) {
    const { mediaParts, unattachedBinaryAssetNames } = collectMediaPartsFromReferences(references);

    const liveRes = await invokeGeminiStructured({
      systemInstruction: skillPack.systemInstruction,
      userPrompt: [
        `Executa o workflow ANIMATE.md v2.0 em modo ${mode}.`,
        `Destino externo: ${adapter.displayName} (suporta áudio nativo=${adapter.verifiedCapabilities.supportsNativeAudioCues}, formato=${format}, duração=${durationSec}s).`,
        `Pedido do utilizador: ${input.instruction}`,
        input.assetProfile?.confirmedFacts.product?.value
          ? `Produto confirmado a preservar: ${input.assetProfile.confirmedFacts.product.value}`
          : '',
        unattachedBinaryAssetNames.length > 0
          ? `Aviso de transparência: estes ficheiros não tiveram conteúdo binário anexado (${unattachedBinaryAssetNames.join(', ')}) — não afirmes ter inspeccionado os seus frames/áudio.`
          : '',
        'Devolve JSON válido correspondendo ao esquema AnimationDeliverableSchema.',
      ]
        .filter(Boolean)
        .join('\n\n'),
      mediaParts,
      schema: AnimationDeliverableSchema,
      postProcessJson: (parsed) => ({
        ...parsed,
        skillFilesLoaded: skillPack.filesLoaded,
        executionMode: 'gemini_live_multimodal',
        honestNoticePtMz:
          unattachedBinaryAssetNames.length > 0
            ? `Gerado via API Gemini (${geminiStatus.model}) aplicando ANIMATE.md v2.0. Ficheiros sem conteúdo binário anexado não foram inspeccionados: ${unattachedBinaryAssetNames.join(', ')}.`
            : `Gerado via API Gemini (${geminiStatus.model}) aplicando ANIMATE.md v2.0.`,
      }),
    });

    if (!liveRes.ok) {
      throwIfLiveGeminiFailed(liveRes);
    }

    return {
      ...liveRes.data,
      skillFilesLoaded: skillPack.filesLoaded,
      executionMode: 'gemini_live_multimodal',
      honestNoticePtMz:
        unattachedBinaryAssetNames.length > 0
          ? `Gerado via API Gemini (${liveRes.model}) aplicando ANIMATE.md v2.0. Ficheiros sem conteúdo binário anexado não foram inspeccionados: ${unattachedBinaryAssetNames.join(', ')}.`
          : `Gerado via API Gemini (${liveRes.model}) aplicando ANIMATE.md v2.0.`,
    };
  }

  // Honest deterministic specialist compiler (ZERO fake AI vision claims)
  const cf = input.assetProfile?.confirmedFacts;
  const subjectName = cf?.product?.value || cf?.service?.value || 'the supplied subject/product';
  const brandName = cf?.brandName?.value;
  const priceText = cf?.promotionalPrice?.value || cf?.regularPrice?.value;
  const hasHuman = /\b(mulher|homem|pessoa|modelo|woman|man|person|model|cliente|m[aã]o|hand|retrato)\b/i.test(
    input.instruction,
  );
  const isMozambique = /\b(mo[çc]ambique|maputo|matola|beira|nampula|mt\b|mzn\b|mozambican)\b/i.test(
    `${input.instruction} ${priceText || ''}`,
  );
  const hasTransformation = /\b(transform|morph|muda(?:r)?|troca(?:r)?|passa(?:r)?\s+de|vira(?:r)?|revela(?:r)?|abre|open)\b/i.test(
    input.instruction,
  );
  const isStopMotion = medium === 'stop_motion';

  const castingNote = hasHuman
    ? mode === 'IMAGE_TO_VIDEO' || mode === 'VIDEO_RECREATE'
      ? 'Preservar integralmente a pessoa original da imagem/vídeo sem alterar tom de pele, rosto, cabelo ou idade.'
      : isMozambique
        ? 'Casting contemporâneo adulto (20–35 anos) com styling actual adequado ao produto; definir tom e subtom de pele específicos e mantê-los idênticos entre beats, sem estereótipos nem bandeiras/tecidos tradicionais não pedidos.'
        : 'Definir traços faciais, tom de pele e styling consistentes e mantê-los bloqueados em todos os beats.'
    : undefined;

  const envMaterials = isStopMotion
    ? 'Handmade miniature tabletop set built from matte dyed paper craft, hand-sculpted polymer clay with subtle fingerprints, matte wood base, zero glossy CGI sheen.'
    : medium === 'motion_graphics'
      ? 'Clean modular vector planes, crisp typographic hierarchy, disciplined matte background surface, smooth custom bezier easing.'
      : medium === 'cgi_3d'
        ? 'Physically based studio materials with distinct roughness contrast, beveled geometry, subtle indirect bounce, and crisp specular highlights.'
        : 'Authentic physical studio/location textures with real surface grain, accurate light wrap, and grounded contact shadows.';

  const lightingText = isStopMotion
    ? 'Constant practical miniature studio key light from 45° left with soft bounce card on right; zero flicker between stepped 12fps frames.'
    : medium === 'motion_graphics'
      ? 'Uniform graphic luminance maintaining WCAG-clear contrast across all animated layers.'
      : 'Directional studio key light matched to the subject silhouette, soft ambient fill preserving shadow detail, consistent color temperature across all beats.';

  const beatCount = Math.max(3, Math.min(6, input.sceneCount ?? (durationSec <= 8 ? 3 : 4)));
  const segDur = durationSec / beatCount;

  const beatBlueprints = isStopMotion
    ? [
        {
          shot: 'S0 — Estabelecimento em maquete macro',
          action: `Paper and clay set components settle with stepped 12fps tactile increments around ${subjectName}; subject remains anchored while supporting cut-paper accents slide into frame.`,
          cam: 'Locked-off tripod macro shot aimed straight at central set plane; zero digital shake.',
          trans: 'Cut-on-action matching central silhouette.',
          audio: 'Tactile paper rustle + soft clay placement tap (no music override).',
          exit: `${subjectName} clearly grounded with cast contact shadows established.`,
        },
        {
          shot: 'S1 — Interacção material e reveal',
          action: `Handcrafted props rotate and open in crisp 12fps stepped poses, drawing visual focus strictly onto ${subjectName} label and texture without altering product geometry.`,
          cam: 'Measured slow stepped push-in (10% travel) keeping horizon level.',
          trans: 'Physical object wipe across foreground paper edge.',
          audio: 'Subtle wood/cardboard slide cue synchronized to motion peak.',
          exit: 'Hero subject occupies central focal zone unobstructed.',
        },
        {
          shot: 'S2 — Hero composition & hold',
          action: `All handmade props come to complete rest; ${subjectName} holds crisp and readable inside the frame with steady practical lighting for final brand perception.`,
          cam: 'Locked-off steady tripod frame; zero jitter.',
          trans: 'Clean 1.5s hold with reserved negative space for external logo/price overlay.',
          audio: 'Clean acoustic bell/soft resolve fading naturally.',
          exit: 'Stable final hero frame ready for post-production Portuguese typography.',
        },
        {
          shot: 'S3 — Assinatura e CTA',
          action: `Minimal subtle paper corner settles cleanly around outer margin leaving central copy zone completely motionless.`,
          cam: 'Locked-off static frame.',
          trans: 'Hold to end.',
          audio: 'Tail ambience decay.',
          exit: 'Clean final frame.',
        },
      ]
    : [
        {
          shot: `S0 — Plano inicial (${mode === 'IMAGE_TO_VIDEO' ? 'Frame de partida preservado' : 'Abertura'})`,
          action:
            mode === 'IMAGE_TO_VIDEO'
              ? `Begin from the exact visual layout of the supplied image; keep ${subjectName} identity and background structure locked while introducing only subtle controlled atmospheric motion.`
              : `Open on ${subjectName} grounded cleanly in frame as directional key light sweeps across its real surface texture, pulling immediate visual focus.`,
          cam: 'Smooth controlled dolly push-in (gentle speed, level horizon, single movement axis).',
          trans: 'Direct continuous reveal or clean cut-on-action.',
          audio: 'Subtle ambient room tone + gentle rising swoosh synced to light reveal.',
          exit: `${subjectName} established sharply with coherent directional light.`,
        },
        {
          shot: 'S1 — Acção principal & detalhe físico',
          action: hasTransformation
            ? `Initiate the controlled visual transition triggered cleanly along the edge of ${subjectName}; propagate across surface material while keeping core identity and anchor geometry locked.`
            : `Execute one clear purposeful movement around ${subjectName} demonstrating surface material response, real weight, and believable shadows without simultaneous competing actions.`,
          cam: 'Short lateral tracking arc (max 15° rotation) maintaining sharp focus on hero label/face.',
          trans: 'Match-cut aligning silhouette axis into hero framing.',
          audio: 'Crisp physical foley (click, fabric rustle, liquid flow, or tactile tap) matched to movement.',
          exit: 'Movement resolves cleanly into poised three-quarter hero pose.',
        },
        {
          shot: 'S2 — Hero shot & hold de leitura',
          action: `Motion decelerates smoothly to full rest presenting ${subjectName} completely legible and balanced, leaving clean uncluttered negative space for post-production Portuguese copy and original logo.`,
          cam: 'Locked-off stable hero frame with soft background depth separation.',
          trans: 'Clean 1.5–2.0s hold.',
          audio: 'Resolved warm bass/chime hit landing precisely as hero settles.',
          exit: 'Unchanging stable hero composition ready for brand overlay.',
        },
        {
          shot: 'S3 — Fecho comercial',
          action: `Hold crisp composition on ${subjectName} keeping typography-safe band completely still for exact offer/CTA readability.`,
          cam: 'Locked-off static frame.',
          trans: 'Hold to end.',
          audio: 'Gentle decay to clean silence.',
          exit: 'Final readable frame.',
        },
      ];

  const timecodedBeats: AnimationBeat[] = [];
  for (let i = 0; i < beatCount; i++) {
    const startSec = Number((i * segDur).toFixed(1));
    const endSec = i === beatCount - 1 ? durationSec : Number(((i + 1) * segDur).toFixed(1));
    const bp = beatBlueprints[Math.min(i, beatBlueprints.length - 1)];
    timecodedBeats.push({
      beatNumber: i + 1,
      timecode: `${formatTimecode(startSec)}–${formatTimecode(endSec)}`,
      startSec,
      endSec,
      shotAndState: bp.shot,
      subjectProductAction: bp.action,
      camera: bp.cam,
      transitionAndText: bp.trans,
      audioCue: bp.audio,
      exitState: bp.exit,
    });
  }

  const invariants: string[] = [
    `Identidade e geometria exacta de ${subjectName}.`,
    brandName ? `Identidade de marca "${brandName}" (aplicar logótipo original em pós-produção).` : 'Logótipo e textos comerciais exactos em camada externa editável.',
    'Direcção de luz, temperatura de cor e eixo de câmara consistentes entre todos os beats.',
    ...(hasHuman ? ['Identidade facial, anatomia de mãos, cabelo e tom/subtom base de pele bloqueados.'] : []),
    ...(isStopMotion ? ['Textura artesanal mate e cadência constante de 12fps sem interpolação suave CGI.'] : []),
  ];

  const variables: string[] = [
    'Posição controlada de câmara (um movimento simples por beat).',
    'Acção principal prevista no beat correspondente.',
    'Transição de luz ou adereço secundário apenas nos timecodes declarados.',
  ];

  const continuityLocks: AnimationContinuityLock[] = [
    { lock: 'PRODUCT_LOCK', instruction: `Preserve exact geometry, proportions, surface finish, and label layout of ${subjectName} across every beat.` },
    { lock: 'LIGHTING_LOCK', instruction: lightingText },
    { lock: 'CAMERA_AXIS_LOCK', instruction: 'Maintain consistent horizon line and screen direction across cuts; avoid contradictory camera moves.' },
    { lock: 'TYPOGRAPHY_LOCK', instruction: 'Keep critical Portuguese text, prices in MT, and brand logo motionless in clean negative space or apply in post-production.' },
    { lock: 'FINAL_COMPOSITION_LOCK', instruction: `Settle cleanly into an unobstructed final hold for at least 1.5s ending at ${formatTimecode(durationSec)}.` },
  ];
  if (hasHuman) {
    continuityLocks.push({
      lock: 'IDENTITY_LOCK',
      instruction: 'Lock facial proportions, hair, wardrobe, and apparent adult age across every beat.',
    });
    continuityLocks.push({
      lock: 'SKIN_TONE_LOCK',
      instruction: 'Maintain uniform base skin hue and undertone across face, neck, and hands; lighting alters highlights only, never skin identity.',
    });
  }
  if (isStopMotion) {
    continuityLocks.push({
      lock: 'MATERIAL_LOCK',
      instruction: 'Preserve matte tactile handmade clay and cut-paper textures with stepped 12fps physical motion; no glossy CGI smoothing.',
    });
  }

  const transformationMechanics = hasTransformation
    ? {
        trigger: `Defined gesture or beat cue at ${timecodedBeats[1]?.timecode || '00:02–00:04'}.`,
        initiation: `Starts precisely along the anchored edge of ${subjectName}.`,
        propagation: 'Moves progressively in one consistent direction over ~1.5s.',
        materialResponse: isStopMotion ? 'Stepped tactile frame-by-frame paper/clay rearrangement.' : 'Realistic fold, tension, or refraction response without glitch artifacts.',
        structuralChange: 'Only explicitly designated variable elements change state.',
        colorGraphicChange: 'Palette stays aligned to approved visual bible.',
        resolution: 'New state decelerates and locks into crisp sharp silhouette.',
        hold: 'Minimum 1.5s completely stable final hold.',
      }
    : undefined;

  const negativeConstraints = [
    'no flicker',
    'no morphing or melted product geometry',
    'no extra fingers or distorted anatomy',
    'no simultaneous contradictory camera moves',
    'no AI-garbled Portuguese text or fake logos',
    ...(hasHuman ? ['no skin whitening or tonal drift between shots'] : []),
    ...(isStopMotion ? ['no 60fps smooth motion blur', 'no glossy plastic CGI look'] : []),
  ].join(', ');

  const supportsNativeAudio = adapter.verifiedCapabilities.supportsNativeAudioCues;
  const audioLimitation = supportsNativeAudio
    ? `O adaptador ${adapter.displayName} aceita pistas de áudio no prompt; rever sincronia final em edição.`
    : `${adapter.displayName} não confirma geração nativa integrada de áudio neste registo — usar esta cue sheet separadamente em pós-produção.`;

  const compiledSections = [
    `[1. OBJECTIVE & FORMAT]\nMode: ${mode} | Target: ${adapter.displayName} | Duration: ${durationSec}s | Aspect Ratio: ${format} | Medium: ${medium}.`,
    `[2. CONCEPT & ART DIRECTION]\n${input.instruction.trim()}${isStopMotion ? ' Authentic handcrafted stop-motion animation at stepped 12fps cadence.' : ''}`,
    castingNote ? `[3. CASTING & IDENTITY]\n${castingNote}` : '',
    `[4. SUBJECT / PRODUCT LOCK]\n${subjectName}. ${brandName ? `Brand: ${brandName}.` : ''} Keep geometry, label, and proportions identical across all beats.`,
    `[5. ENVIRONMENT & MATERIALS]\n${envMaterials}`,
    `[6. INVARIANTS & VARIABLES]\nInvariants: ${invariants.join(' ')} Variables: ${variables.join(' ')}`,
    transformationMechanics
      ? `[7. TRANSFORMATION MECHANICS]\nTrigger: ${transformationMechanics.trigger} Initiation: ${transformationMechanics.initiation} Propagation: ${transformationMechanics.propagation} Material: ${transformationMechanics.materialResponse} Resolution: ${transformationMechanics.resolution} Hold: ${transformationMechanics.hold}`
      : '',
    `[8. TIMECODED STORYBOARD (00:00–${formatTimecode(durationSec)})]\n${timecodedBeats
      .map(
        (b) =>
          `Beat ${String(b.beatNumber).padStart(2, '0')} (${b.timecode}) | ${b.shotAndState} | Action: ${b.subjectProductAction} | Camera: ${b.camera} | Exit: ${b.exitState}`,
      )
      .join('\n')}`,
    `[9. CAMERA & EDITING]\nUse one clear movement axis per beat. Avoid combining macro push-in, full orbit, and whip-pan inside the same second.`,
    `[10. TYPOGRAPHY & GRAPHIC OVERLAYS]\nKeep critical commercial copy${priceText ? ` ("${priceText}")` : ''} and brand logo in uncluttered negative space for reliable post-production overlay. Never stretch glyphs.`,
    `[11. LIGHTING]\n${lightingText}`,
    `[12. AUDIO & SYNC CUES]\n${timecodedBeats.map((b) => `${b.timecode}: ${b.audioCue}`).join(' | ')} (${supportsNativeAudio ? 'Embedded cue' : 'Separate post-production cue sheet'}).`,
    `[13. FINAL COMPOSITION & HOLD]\nEnd cleanly on the unobstructed hero shot holding steady until ${formatTimecode(durationSec)}.`,
    `[14. NEGATIVE CONSTRAINTS]\n${negativeConstraints}.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const uninspectedMedia = references.filter(
    (r) =>
      (r.mediaKind === 'image' || r.mediaKind === 'video' || /\.(png|jpe?g|webp|mp4|mov|webm)$/i.test(r.name)) &&
      !r.description?.trim() &&
      !r.ocrTextHint?.trim(),
  );

  const honestNoticePtMz =
    !geminiStatus.configured && uninspectedMedia.length > 0
      ? `O conteúdo visual de ${uninspectedMedia.map((m) => m.name).join(', ')} não foi inspeccionado automaticamente. Adiciona uma breve descrição para maior precisão.`
      : '';

  return AnimationDeliverableSchema.parse({
    mode,
    medium,
    durationSec,
    aspectRatio: format,
    targetAdapterId: adapter.adapterId,
    targetAdapterName: adapter.displayName,
    supportsNativeAudio,
    visualBibleSummary: {
      palette: 'Derivada da identidade do sujeito com contraste controlado e legibilidade mobile.',
      environmentAndMaterials: envMaterials,
      cameraAndPerspective: isStopMotion ? 'Tripé macro estável com eixo travado.' : 'Câmara comercial controlada (um movimento por beat).',
      lightingDirection: lightingText,
      castingNotePtMz: castingNote,
    },
    invariants,
    variables,
    transformationMechanics,
    continuityLocks,
    timecodedBeats,
    audioSyncDirection: {
      musicStyle: isStopMotion
        ? 'Percussão acústica orgânica e foley táctil discreto.'
        : 'Trilha instrumental minimalista coerente com o ritmo dos beats.',
      bpmEstimate: isStopMotion ? 96 : 108,
      syncCues: timecodedBeats.map((b) => `${b.timecode} — ${b.audioCue}`),
      limitationNotePtMz: audioLimitation,
    },
    promptAudit: mode === 'REVERSE_ENGINEER_PROMPT' ? buildPromptAudit(input.instruction) : undefined,
    compiledPrompt: compiledSections,
    negativeConstraints,
    skillFilesLoaded: skillPack.filesLoaded,
    executionMode: 'deterministic_specialist_compiler',
    honestNoticePtMz,
  });
}
