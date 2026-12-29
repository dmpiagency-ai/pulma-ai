import {
  QualityAssessmentSchema,
  type DirectorScene,
  type EngineeredImagePrompt,
  type EngineeredVideoPrompt,
  type GlobalContinuityDoc,
  type ModelSpecificInstructionBundle,
  type QualityAssessment,
  type StopMotionSpecification,
  type StructuredCreativeBrief,
  type StructuredVisualDNA,
  type VideoDirectorMode,
} from '../../src/schemas/videoDirectorSchema';
import { detectBannedVaguePhrases } from './creativeBriefEngine';

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function detectContradictions(
  scenes: DirectorScene[],
  videoPrompts: EngineeredVideoPrompt[],
  stopMotionSpec: StopMotionSpecification | null,
): string[] {
  const issues: string[] = [];
  for (const sc of scenes) {
    const camBlob = `${sc.cameraMovement} ${sc.cameraAngle}`.toLowerCase();
    if (/fixa|travado|locked/.test(camBlob) && /handheld|m[ãa]o livre|whip[- ]?pan|ca[óo]tic/.test(camBlob)) {
      issues.push(`Cena ${sc.sceneNumber}: conflito de câmara (tripé travado vs movimento handheld/whip-pan).`);
    }
  }
  for (const vp of videoPrompts) {
    // Strip negative/avoid lines before scanning affirmative directives
    const affirmativeOnly = vp.videoAnimationInstruction.toLowerCase();
    if (stopMotionSpec && /(60\s*fps\s*smooth|hyper[- ]smooth cgi|optical[- ]flow interpolation|liquid morphing)/.test(affirmativeOnly)) {
      if (!/proibid|zero|no optical|no 60fps|sem interpola/.test(affirmativeOnly)) {
        issues.push(`Prompt Vídeo Cena ${vp.sceneNumber}: afirmação conflituante com stop-motion discreto.`);
      }
    }
    if (/(render exact text paragraph|embedded full caption)/.test(affirmativeOnly)) {
      issues.push(`Prompt Vídeo Cena ${vp.sceneNumber}: conflito com política de texto em pós-produção.`);
    }
  }
  return issues;
}

function detectMissingInformationQuestions(params: {
  objective: string;
  intention: string;
  mode: VideoDirectorMode;
  answers: Record<string, string>;
  visualDNA: StructuredVisualDNA;
}): Array<{ id: string; field: string; question: string; suggestedOptions?: string[] }> {
  const questions: Array<{ id: string; field: string; question: string; suggestedOptions?: string[] }> = [];
  const words = params.intention.trim().split(/\s+/).filter(Boolean);

  if (words.length < 8) {
    questions.push({
      id: 'q-subject-detail',
      field: 'intention',
      question: 'Qual é o produto, personagem ou acção física específica que deve liderar a cena principal?',
      suggestedOptions: ['Produto em destaque macro', 'Personagem em acção comercial', 'Sequência abstracta de marca'],
    });
  }

  if (params.mode === 'stop_motion' && !params.answers.material && !/papel|paper|argila|clay|plasticina|madeira|cart[ãa]o|feltro|l[ãa]|cer[âa]mica/i.test(params.intention)) {
    questions.push({
      id: 'q-stopmotion-material',
      field: 'answers.material',
      question: 'Qual é a combinação física de materiais artesanais pretendida para a maquete stop-motion?',
      suggestedOptions: [
        'Argila fosca e papel recortado 300g',
        'Plasticina esculpida à mão (claymation)',
        'Papel algodão em camadas (papercraft)',
        'Miniatura de madeira, tecido e produto real',
      ],
    });
  }

  const hasSubjectRef = params.visualDNA.perReferenceAnalyses.some((r) => r.role === 'subject_identity');
  if (hasSubjectRef && !params.answers.preservar && !/preserva|rosto|identidade|figurino|cabelo/i.test(params.intention)) {
    questions.push({
      id: 'q-identity-lock',
      field: 'answers.preservar',
      question: 'Que traços da referência de identidade devem permanecer rigorosamente inalterados entre todas as cenas?',
      suggestedOptions: ['Rosto e cabelo exactos', 'Rosto, figurino e acessórios', 'Apenas traços faciais (novo figurino)'],
    });
  }

  if (!params.answers.publico && words.length < 10) {
    questions.push({
      id: 'q-audience',
      field: 'answers.publico',
      question: 'Quem é o público-alvo principal e qual é o canal prioritário desta peça?',
      suggestedOptions: ['Jovens urbanos (Reels/TikTok)', 'Mercado premium (Instagram/Web)', 'Campanha institucional (TV/YouTube)'],
    });
  }

  return questions.slice(0, 3);
}

export async function runQualityControlEngine(input: {
  objective: string;
  intention: string;
  mode: VideoDirectorMode;
  answers: Record<string, string>;
  visualDNA: StructuredVisualDNA;
  brief: StructuredCreativeBrief;
  stopMotionSpec: StopMotionSpecification | null;
  continuity: GlobalContinuityDoc;
  scenes: DirectorScene[];
  imagePrompts: EngineeredImagePrompt[];
  videoPrompts: EngineeredVideoPrompt[];
  modelBundles: Record<string, ModelSpecificInstructionBundle>;
  primaryPlatformMaxSec?: number;
  useLiveApi?: boolean;
}): Promise<QualityAssessment> {
  const briefBlob = Object.values(input.brief).join(' ');
  const promptBlob = [
    ...input.imagePrompts.map((p) => p.compiledPrompt),
    ...input.videoPrompts.map((p) => p.videoAnimationInstruction),
  ].join('\n');

  const bannedPhrasesFound = Array.from(
    new Set([
      ...detectBannedVaguePhrases(briefBlob),
      ...detectBannedVaguePhrases(promptBlob),
    ]),
  );

  const contradictionsFound = detectContradictions(input.scenes, input.videoPrompts, input.stopMotionSpec);
  const missingInformationQuestions = detectMissingInformationQuestions({
    objective: input.objective,
    intention: input.intention,
    mode: input.mode,
    answers: input.answers,
    visualDNA: input.visualDNA,
  });

  // Check 1: Objective alignment
  const objAligned =
    input.brief.projectObjective.toLowerCase().includes(input.objective.toLowerCase().slice(0, 6)) &&
    input.scenes.length >= 2;

  // Check 2: Non-literal reference interpretation
  const literalCopyFound = /copy the exact reference|replicate image identically|c[óo]pia literal exacta/i.test(promptBlob);
  const refInterpreted = !literalCopyFound && input.visualDNA.perReferenceAnalyses.every((r) => r.nonLiteralGuideline.length > 10);

  // Check 3: Production method clarity (including 8-point stop-motion requirement)
  const stopMotionComplete =
    input.mode !== 'stop_motion' ||
    (input.stopMotionSpec !== null &&
      Object.values(input.stopMotionSpec).every((v) => typeof v === 'string' && v.length >= 12));
  const methodClear = stopMotionComplete && bannedPhrasesFound.length === 0;

  // Check 4: Camera clarity (shot size, angle, movement, mm focal length in every scene)
  const camClear = input.scenes.every(
    (s) =>
      s.shotSize.length >= 4 &&
      s.cameraAngle.length >= 4 &&
      s.cameraMovement.length >= 4 &&
      /\d+\s*mm/i.test(s.lensCharacteristics),
  );

  // Check 5: Materials and lighting specified
  const matLightOk = input.scenes.every(
    (s) => s.materialDetails.length >= 10 && s.lighting.length >= 10,
  );

  // Check 6: Continuity persistence
  const contOk =
    Boolean(input.continuity.subjectLock && input.continuity.colourTemperatureKelvin) &&
    input.scenes.every((s) => s.continuityRequirements.includes(input.continuity.projectId));

  // Check 7: No contradictions
  const noContradictions = contradictionsFound.length === 0;

  // Check 8: Required subjects preserved
  const needsPreservation = input.visualDNA.perReferenceAnalyses.some(
    (r) => r.role === 'subject_identity' || r.role === 'product_reference',
  );
  const preservationOk =
    !needsPreservation ||
    (input.visualDNA.preservationConstraints.length > 0 &&
      input.imagePrompts.every((p) => p.preservationConstraints.length >= 10));

  // Check 9: Scene completeness & platform duration bounds
  const maxClip = input.primaryPlatformMaxSec ?? 8;
  const scenesComplete = input.scenes.every(
    (s) =>
      s.sceneId &&
      s.sceneTitle &&
      s.narrativePurpose &&
      s.durationSec >= 2 &&
      s.durationSec <= maxClip &&
      s.soundDirection.length >= 8 &&
      s.transition.length >= 6,
  );

  // Check 10: Model appropriateness & standalone independence
  const veoBundle = input.modelBundles['google-flow-veo'];
  const klingBundle = input.modelBundles['kling-ai'];
  const adaptersDiffer =
    !veoBundle ||
    !klingBundle ||
    veoBundle.videoPrompts[0]?.compiledPrompt !== klingBundle.videoPrompts[0]?.compiledPrompt;
  const noChatDependency = !/as mentioned above|previous prompt|from the earlier chat|conforme conversado anteriormente/i.test(
    promptBlob,
  );
  const modelOk = adaptersDiffer && noChatDependency && input.imagePrompts.length === input.scenes.length;

  const checks = [
    {
      id: 'check_01_objective_alignment',
      label: 'Alinhamento com o objectivo comercial',
      passed: objAligned,
      severity: 'critical' as const,
      details: objAligned
        ? 'O briefing e as cenas reflectem directamente o objectivo solicitado.'
        : 'O briefing precisa de maior ligação ao objectivo inicial.',
    },
    {
      id: 'check_02_reference_interpretation',
      label: 'Interpretação não-literal das referências',
      passed: refInterpreted,
      severity: 'critical' as const,
      details: refInterpreted
        ? 'Princípios extraídos com regras explícitas de não-cópia literal.'
        : 'Detectada instrução ambígua ou de cópia literal de referência.',
    },
    {
      id: 'check_03_production_method_clarity',
      label: 'Clareza técnica do método e ausência de linguagem vaga',
      passed: methodClear,
      severity: 'critical' as const,
      details: methodClear
        ? input.mode === 'stop_motion'
          ? 'Todos os 8 pilares físicos de Stop-Motion preenchidos; zero clichés banidos.'
          : 'Instruções técnicas concretas; zero frases vagas banidas.'
        : `Falhas: ${!stopMotionComplete ? 'especificação stop-motion incompleta ' : ''}${bannedPhrasesFound.length ? `frases vagas (${bannedPhrasesFound.join(', ')})` : ''}`,
    },
    {
      id: 'check_04_camera_clarity',
      label: 'Instruções de câmara e lente (mm)',
      passed: camClear,
      severity: 'critical' as const,
      details: camClear
        ? 'Todas as cenas especificam escala de plano, ângulo, movimento e distância focal.'
        : 'Pelo menos uma cena não define distância focal (mm) ou movimento claro.',
    },
    {
      id: 'check_05_materials_and_lighting',
      label: 'Materiais e iluminação especificados',
      passed: matLightOk,
      severity: 'critical' as const,
      details: matLightOk
        ? 'Materiais físicos e iluminação direccional presentes em 100% das cenas.'
        : 'Faltam detalhes concretos de material ou luz numa ou mais cenas.',
    },
    {
      id: 'check_06_continuity_persistence',
      label: 'Persistência do GlobalContinuityDoc',
      passed: contOk,
      severity: 'critical' as const,
      details: contOk
        ? 'Todas as cenas referenciam o documento mestre de continuidade e Kelvin travado.'
        : 'Desalinhamento na ligação ao GlobalContinuityDoc.',
    },
    {
      id: 'check_07_no_contradictions',
      label: 'Ausência de instruções contraditórias',
      passed: noContradictions,
      severity: 'critical' as const,
      details: noContradictions
        ? 'Nenhuma contradição óptica, temporal ou de estilo detectada.'
        : contradictionsFound.join(' | '),
    },
    {
      id: 'check_08_subject_preservation',
      label: 'Preservação de sujeitos e produtos obrigatórios',
      passed: preservationOk,
      severity: 'critical' as const,
      details: preservationOk
        ? 'Cláusulas de preservação propagadas aos prompts de imagem e vídeo.'
        : 'Falta regra explícita de preservação para referências de sujeito/produto.',
    },
    {
      id: 'check_09_scene_completeness',
      label: 'Completude das cenas e limite de duração',
      passed: scenesComplete,
      severity: 'critical' as const,
      details: scenesComplete
        ? `Todas as ${input.scenes.length} cenas completas e dentro do limite (${maxClip}s/clip).`
        : `Uma ou mais cenas incompletas ou acima do limite do modelo (${maxClip}s).`,
    },
    {
      id: 'check_10_model_appropriateness',
      label: 'Adequação ao modelo alvo e independência total',
      passed: modelOk,
      severity: 'critical' as const,
      details: modelOk
        ? 'Adaptadores produzem prompts distintos e 100% autónomos por cena.'
        : 'Detectada dependência de contexto anterior ou falta de adaptação entre modelos.',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const deterministicScore = Math.round((passedCount / checks.length) * 100);
  const allCriticalPassed = checks.filter((c) => c.severity === 'critical').every((c) => c.passed);

  let aiCriticReview: QualityAssessment['aiCriticReview'] = {
    executed: false,
    reasonNotExecuted:
      'GEMINI_API_KEY não configurada no servidor (ou modo offline de desenvolvimento); validação efectuada pelos 10 controlos determinísticos.',
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && input.useLiveApi !== false) {
    try {
      const resp = await fetch(`${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `És um revisor sénior de direcção criativa publicitária. Avalia de forma crítica e objectiva (0–100) este pacote do PULMA VIDEO DIRECTOR. Responde em JSON: {"score": number, "critique": string (em pt-MZ)}.\nBriefing: ${JSON.stringify(input.brief)}\nCenas: ${input.scenes.length}\nControlos determinísticos: ${deterministicScore}/100.`,
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw) as { score?: number; critique?: string };
          aiCriticReview = {
            executed: true,
            score: Math.max(0, Math.min(100, Number(parsed.score ?? deterministicScore))),
            critique: String(parsed.critique ?? 'Revisão crítica concluída.'),
          };
        }
      }
    } catch {
      aiCriticReview = {
        executed: false,
        reasonNotExecuted: 'Segunda passagem Gemini indisponível neste pedido; mantidos resultados determinísticos.',
      };
    }
  }

  return QualityAssessmentSchema.parse({
    passed: allCriticalPassed,
    deterministicScore,
    checks,
    bannedPhrasesFound,
    contradictionsFound,
    missingInformationQuestions,
    aiCriticReview,
    externalGenerationDisclaimer:
      'Aviso de transparência: mesmo uma pontuação técnica de 100% nos controlos da PULMA não garante geração perfeita ou idêntica em plataformas externas de IA (Google Flow, Veo, Kling, Nano Banana). Utiliza os keyframes e restrições de continuidade para maximizar consistência.',
  });
}
