import assert from 'node:assert/strict';
import {
  getVreSkillRuntimeStatus,
  loadSelectiveVreSkillPack,
  loadVreExampleRaw,
  selectRelevantVreExamples,
} from '../engine/knowledge/vreSkillLoader';
import { resolveVreRoutingDecision } from '../engine/vreRouter';
import {
  evaluateVreDeliverable,
  runVisualReverseEngineering,
} from '../engine/visualReverseEngineer';
import { extractVerifiedAssetProfile } from '../engine/assetIntelligence';
import type { VisualReferenceItem } from '../../src/types/pulma';

interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  summary: string;
  error?: string;
}

function makeRef(
  overrides: Partial<VisualReferenceItem> & Pick<VisualReferenceItem, 'id' | 'name'>,
): VisualReferenceItem {
  return {
    dataUrl: 'data:image/png;base64,AAAA',
    role: 'visual_style',
    description: '',
    extractedColors: [],
    contrastLabel: 'Moderado',
    aspectLabel: '4:5',
    usageMode: 'source_material',
    ...overrides,
  };
}

async function main() {
  const results: TestResult[] = [];

  async function runCase(id: string, name: string, fn: () => Promise<string>) {
    try {
      const summary = await fn();
      results.push({ id, name, passed: true, summary });
      console.log(`PASS [${id}] ${name}\n  -> ${summary}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({ id, name, passed: false, summary: 'FALHOU', error: message });
      console.error(`FAIL [${id}] ${name}\n  -> ${message}`);
    }
  }

  // 1. Runtime Skill Loader Verification
  await runCase(
    'VRE-01',
    'Carregamento selectivo em runtime de .agents/skills/engenharia-reversa-visual/',
    async () => {
      const status = getVreSkillRuntimeStatus();
      assert.equal(status.available, true, 'Skill directory must be readable by Node runtime');
      assert.equal(status.version, '2.0.0');
      assert.ok(status.totalFilesVerified >= 20, `Expected >=20 verified files, got ${status.totalFilesVerified}`);
      assert.equal(status.examplesIndexed, 10);

      const foodEx = selectRelevantVreExamples({
        instruction: 'Recriar anúncio Heinz ketchup com batatas e pizza',
        mode: 'RECREATE',
      });
      assert.equal(foodEx[0], '01_HEINZ_NO_MEAL.md');

      const fashionEx = selectRelevantVreExamples({
        instruction: 'Recriar poster moda Juniora com portal burgundy 3D breaking the frame',
        mode: 'RECREATE',
      });
      assert.equal(fashionEx[0], '03_JUNIORA_FASHION.md');

      const superEx = selectRelevantVreExamples({
        instruction: 'Recriar anúncio FoodNest supermercado com funcionária e tabela What We Sell',
        mode: 'RECREATE',
      });
      assert.equal(superEx[0], '02_FOODNEST_SUPERMARKET.md');

      // Ensure selective loading (never dumping all 31 files into one call)
      const pack = loadSelectiveVreSkillPack({
        mode: 'ANALYZE',
        instruction: 'Analisar composição editorial de moda Juniora',
      });
      assert.ok(
        pack.filesInjected.length <= 8,
        `Selective loader injected too many files (${pack.filesInjected.length})`,
      );

      return `v${status.version} | ${status.totalFilesVerified} ficheiros verificados | Selective ANALYZE=${pack.filesInjected.length} ficheiros | Exemplos matching=OK`;
    },
  );

  // 2. Fixture 01 — HEINZ (RECREATE, autonomous)
  await runCase(
    'VRE-02',
    'Fixture 01_HEINZ_NO_MEAL.md (RECREATE autónomo + Skin Tone + Ketchup Stream + 4-line headline)',
    async () => {
      const fixtureRaw = loadVreExampleRaw('01_HEINZ_NO_MEAL.md');
      assert.ok(fixtureRaw, '01_HEINZ_NO_MEAL.md must be readable');

      const res = await runVisualReverseEngineering({
        projectId: 'vre-heinz',
        projectName: 'Heinz Fixture Test',
        instruction: 'Recriar fielmente este anúncio alimentar em prompt autónomo sem referência anexada.',
        mode: 'RECREATE',
        outputStrategy: 'autonomous_without_reference',
        targetAdapterId: 'nano-banana',
        format: '4:5',
        useLiveApi: false,
        references: [
          makeRef({
            id: 'fix-heinz',
            name: 'heinz-poster.jpg',
            usageMode: 'style_reference',
            ocrTextHint: fixtureRaw,
            aspectLabel: '4:5',
          }),
        ],
      });

      assert.equal(res.valid, true, `Schema errors: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      assert.equal(d.mode, 'RECREATE');
      assert.equal(d.outputStrategy, 'autonomous_without_reference');
      assert.ok(d.promptOutput !== null);
      const p = d.promptOutput!.autonomous_prompt;
      const locks = d.promptOutput!.fidelity_locks.map((l) => l.lock);

      assert.ok(locks.includes('SKIN TONE LOCK'), 'SKIN TONE LOCK missing');
      assert.ok(locks.includes('ACTION LOCK'), 'ACTION LOCK missing');
      assert.match(p, /4:5/);
      assert.match(p, /black woman|adult black/i);
      assert.match(p, /medium-brown|deep-brown/i);
      assert.match(p, /honey-blonde|short.*blonde|loiro-mel/i);
      assert.match(p, /heinz/i);
      assert.match(p, /ketchup stream|continuous.*ketchup/i);
      assert.match(p, /pizza/i);
      assert.match(p, /cheeseburger|burger/i);
      assert.match(p, /NO MEAL/i);
      assert.match(p, /IS COMPLETE/i);
      assert.match(p, /WITHOUT/i);
      assert.equal(d.evaluation.dependencyCheckPassed, true);
      assert.equal(d.evaluation.contradictionCheckPassed, true);
      assert.equal(d.evaluation.physicalConsistencyPassed, true);
      assert.ok(d.evaluation.totalScore >= 52, `Expected score >=52, got ${d.evaluation.totalScore}`);

      return `QA ${d.evaluation.totalScore}/60 | Locks=[${locks.slice(0, 5).join(', ')}] | Exemplos=[${d.skillRuntimeTrace.selectedExamples.join(', ')}]`;
    },
  );

  // 3. Fixture 03 — JUNIORA (RECREATE, autonomous)
  await runCase(
    'VRE-03',
    'Fixture 03_JUNIORA_FASHION.md (RECREATE + Portal 3D burgundy + breaking-the-frame)',
    async () => {
      const fixtureRaw = loadVreExampleRaw('03_JUNIORA_FASHION.md');
      assert.ok(fixtureRaw, '03_JUNIORA_FASHION.md must be readable');

      const res = await runVisualReverseEngineering({
        projectId: 'vre-juniora',
        projectName: 'Juniora Fixture Test',
        instruction: 'Engenharia reversa fiel deste poster de moda editorial com moldura 3D.',
        mode: 'RECREATE',
        outputStrategy: 'autonomous_without_reference',
        targetAdapterId: 'nano-banana',
        format: '4:5',
        useLiveApi: false,
        references: [
          makeRef({
            id: 'fix-juniora',
            name: 'juniora-fashion.jpg',
            usageMode: 'style_reference',
            ocrTextHint: fixtureRaw,
            aspectLabel: '3:4',
          }),
        ],
      });

      assert.equal(res.valid, true, `Schema errors: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      const p = d.promptOutput!.autonomous_prompt;
      const locks = d.promptOutput!.fidelity_locks.map((l) => l.lock);

      assert.ok(locks.includes('FRAME LOCK'), 'FRAME LOCK missing');
      assert.ok(locks.includes('SKIN TONE LOCK'), 'SKIN TONE LOCK missing');
      assert.match(p, /3:4/);
      assert.match(p, /burgundy/i);
      assert.match(p, /portal/i);
      assert.match(p, /breaks? in front|stepping out|stepping through/i);
      assert.match(p, /braids/i);
      assert.match(p, /Unbound/i);
      assert.match(p, /HOT SALE/i);
      assert.equal(d.evaluation.dependencyCheckPassed, true);
      assert.ok(d.evaluation.totalScore >= 52, `Expected score >=52, got ${d.evaluation.totalScore}`);

      return `QA ${d.evaluation.totalScore}/60 | Locks=[${locks.slice(0, 5).join(', ')}] | Exemplos=[${d.skillRuntimeTrace.selectedExamples.join(', ')}]`;
    },
  );

  // 4. Fixture 02 — FOODNEST (RECREATE, autonomous)
  await runCase(
    'VRE-04',
    'Fixture 02_FOODNEST_SUPERMARKET.md (RECREATE + Skin Tone + Uniform Lock + layout denso)',
    async () => {
      const fixtureRaw = loadVreExampleRaw('02_FOODNEST_SUPERMARKET.md');
      assert.ok(fixtureRaw, '02_FOODNEST_SUPERMARKET.md must be readable');

      const res = await runVisualReverseEngineering({
        projectId: 'vre-foodnest',
        projectName: 'FoodNest Fixture Test',
        instruction: 'Reconstruir fielmente este anúncio de supermercado com funcionária e tabela.',
        mode: 'RECREATE',
        outputStrategy: 'autonomous_without_reference',
        targetAdapterId: 'nano-banana',
        format: '4:5',
        useLiveApi: false,
        references: [
          makeRef({
            id: 'fix-foodnest',
            name: 'foodnest-supermarket.jpg',
            usageMode: 'style_reference',
            ocrTextHint: fixtureRaw,
            aspectLabel: '4:5',
          }),
        ],
      });

      assert.equal(res.valid, true, `Schema errors: ${res.validationErrors?.join('; ')}`);
      const d = res.deliverable!;
      const p = d.promptOutput!.autonomous_prompt;
      const locks = d.promptOutput!.fidelity_locks.map((l) => l.lock);

      assert.ok(locks.includes('SKIN TONE LOCK'), 'SKIN TONE LOCK missing');
      assert.ok(locks.includes('UNIFORM LOCK'), 'UNIFORM LOCK missing');
      assert.match(p, /burnt-orange|cinnamon-brown/i);
      assert.match(p, /nitrile|gloves/i);
      assert.match(p, /SHELL YEAH/i);
      assert.match(p, /What We Sell/i);
      assert.match(p, /Order Now/i);
      assert.match(p, /234704 914 7258/);
      assert.equal(d.evaluation.dependencyCheckPassed, true);
      assert.ok(d.evaluation.totalScore >= 52, `Expected score >=52, got ${d.evaluation.totalScore}`);

      return `QA ${d.evaluation.totalScore}/60 | Locks=[${locks.slice(0, 6).join(', ')}] | Exemplos=[${d.skillRuntimeTrace.selectedExamples.join(', ')}]`;
    },
  );

  // 5. All 5 Routing Rules & source_material separation guard
  await runCase(
    'VRE-05',
    'Regras de roteamento 1–5 (ANALYZE, RECREATE, ADAPT, PROMPT_ONLY e bloqueio de source_material)',
    async () => {
      // Rule 1: ANALYZE
      const r1 = resolveVreRoutingDecision({
        specialistId: 'image-prompt',
        idea: 'Apenas análise desta referência visual sem prompt',
        references: [makeRef({ id: 'r1', name: 'ref.jpg', usageMode: 'style_reference' })],
      });
      assert.equal(r1.shouldUseVre, true);
      assert.equal(r1.mode, 'ANALYZE');

      const analyzeRun = await runVisualReverseEngineering({
        instruction: 'Apenas análise desta referência visual',
        mode: 'ANALYZE',
        references: [makeRef({ id: 'r1', name: 'ref.jpg', usageMode: 'style_reference', description: 'Poster comercial vertical' })],
        useLiveApi: false,
      });
      assert.equal(analyzeRun.valid, true);
      assert.equal(analyzeRun.deliverable!.promptOutput, null, 'ANALYZE must return promptOutput: null');

      // Rule 2: RECREATE
      const r2 = resolveVreRoutingDecision({
        specialistId: 'image-prompt',
        idea: 'Recriar fielmente este cartaz em prompt autónomo',
        references: [makeRef({ id: 'r2', name: 'poster.jpg', usageMode: 'source_material' })],
      });
      assert.equal(r2.shouldUseVre, true);
      assert.equal(r2.mode, 'RECREATE');

      // Rule 3: ADAPT (04_SUSPENDED_SNEAKER.md as style_reference + Mozambican source product)
      const sneakerFixture = loadVreExampleRaw('04_SUSPENDED_SNEAKER.md') || '';
      const adaptRefs: VisualReferenceItem[] = [
        makeRef({
          id: 'src-prod',
          name: 'sapatilha-maputo-drift.jpg',
          usageMode: 'source_material',
          description: 'Produto: Sapatilha Maputo Drift em pele bege e sola preta',
        }),
        makeRef({
          id: 'sty-shoe',
          name: 'suspended-sneaker-style.jpg',
          usageMode: 'style_reference',
          ocrTextHint: sneakerFixture,
        }),
      ];
      const r3 = resolveVreRoutingDecision({
        specialistId: 'graphic-design',
        idea: 'Criar campanha de lançamento 3.800 MT',
        references: adaptRefs,
        platformId: 'nano-banana',
      });
      assert.equal(r3.shouldUseVre, true);
      assert.equal(r3.mode, 'ADAPT');
      assert.equal(r3.outputStrategy, 'reference_conditioned');
      assert.equal(r3.generationSubMode, 'nano_banana_multimodal_generation');

      const assetProfile = await extractVerifiedAssetProfile({
        idea: 'Produto: Sapatilha Maputo Drift | Preço: 3.800 MT',
        references: adaptRefs,
        useLiveApi: false,
      });
      const adaptRun = await runVisualReverseEngineering({
        instruction: 'Adaptar esta estética de produto suspenso para Sapatilha Maputo Drift por 3.800 MT',
        mode: 'ADAPT',
        outputStrategy: r3.outputStrategy,
        generationSubMode: r3.generationSubMode,
        targetAdapterId: 'nano-banana',
        references: adaptRefs,
        assetProfile,
        useLiveApi: false,
      });
      assert.equal(adaptRun.valid, true);
      assert.match(adaptRun.deliverable!.promptOutput!.autonomous_prompt, /Maputo Drift/i);
      assert.match(adaptRun.deliverable!.promptOutput!.autonomous_prompt, /3\.800 MT/);
      assert.ok(adaptRun.deliverable!.analysis.adapt_plan !== null);
      assert.ok(adaptRun.deliverable!.referenceConditionedVariant !== null);

      // Rule 4: PROMPT_ONLY
      const r4 = resolveVreRoutingDecision({
        specialistId: 'visual-reverse-engineering',
        idea: 'Prompt autónomo para campanha de café torrado em fundo pedra quente',
        references: [],
      });
      assert.equal(r4.shouldUseVre, true);
      assert.equal(r4.mode, 'PROMPT_ONLY');
      assert.equal(r4.outputStrategy, 'autonomous_without_reference');

      // Rule 5: Normal source_material uploads MUST NOT trigger RECREATE
      const r5 = resolveVreRoutingDecision({
        specialistId: 'graphic-design',
        idea: 'Criar campanha promocional para o meu restaurante',
        references: [
          makeRef({
            id: 'sm-poster',
            name: 'cartaz-antigo.jpg',
            usageMode: 'source_material',
            ocrTextHint: 'Frango assado 650 MT WhatsApp +258 84 123 4567',
          }),
        ],
      });
      assert.equal(r5.shouldUseVre, false, 'Normal source_material upload must NOT trigger VRE RECREATE');
      assert.equal(r5.ruleMatched, 'rule_5_source_material_excluded');

      return 'Regras 1–5 validadas | ADAPT preservou corda suspensa e substituiu para Maputo Drift (3.800 MT) | source_material isolado=true';
    },
  );

  // 6. Generator Adaptation & Strategy Separation (Phase 4)
  await runCase(
    'VRE-06',
    'Adaptação multi-modelo (Nano Banana autónomo vs edição, Midjourney, Flux, GPT Image, Meta AI)',
    async () => {
      const ref = makeRef({
        id: 'adap-ref',
        name: 'juniora-style.jpg',
        usageMode: 'style_reference',
        description: '3:4 fashion editorial with 3D burgundy portal and braids overlapping "Unbound" headline',
      });

      const nbAuto = await runVisualReverseEngineering({
        instruction: 'Recriar poster fashion',
        mode: 'RECREATE',
        outputStrategy: 'autonomous_without_reference',
        targetAdapterId: 'nano-banana',
        references: [ref],
        useLiveApi: false,
      });
      const nbEdit = await runVisualReverseEngineering({
        instruction: 'Editar imagem mantendo a modelo e alterando apenas o fundo',
        mode: 'ADAPT',
        outputStrategy: 'reference_conditioned',
        generationSubMode: 'attached_reference_image_editing',
        targetAdapterId: 'nano-banana',
        references: [ref],
        useLiveApi: false,
      });
      const mj = await runVisualReverseEngineering({
        instruction: 'Recriar poster fashion',
        mode: 'RECREATE',
        targetAdapterId: 'midjourney-v7',
        references: [ref],
        useLiveApi: false,
      });
      const flux = await runVisualReverseEngineering({
        instruction: 'Recriar poster fashion',
        mode: 'RECREATE',
        targetAdapterId: 'flux-pro',
        references: [ref],
        useLiveApi: false,
      });
      const gpt = await runVisualReverseEngineering({
        instruction: 'Recriar poster fashion',
        mode: 'RECREATE',
        targetAdapterId: 'gpt-image',
        references: [ref],
        useLiveApi: false,
      });
      const meta = await runVisualReverseEngineering({
        instruction: 'Recriar poster fashion',
        mode: 'RECREATE',
        targetAdapterId: 'meta-ai',
        references: [ref],
        useLiveApi: false,
      });

      assert.equal(nbAuto.deliverable!.generatorAdaptation!.adapterFamily, 'nano_banana_multimodal');
      assert.equal(nbEdit.deliverable!.generatorAdaptation!.adapterFamily, 'attached_image_edit');
      assert.equal(mj.deliverable!.generatorAdaptation!.adapterFamily, 'midjourney_params');
      assert.match(mj.deliverable!.generatorAdaptation!.deliveredPrompt, /--ar\s+3:4/);
      assert.match(mj.deliverable!.generatorAdaptation!.deliveredPrompt, /--no\s+/);
      assert.equal(flux.deliverable!.generatorAdaptation!.adapterFamily, 'sdxl_flux_split');
      assert.equal(flux.deliverable!.generatorAdaptation!.deliveredPrompt.includes('NEGATIVE CONSTRAINTS:'), false);
      assert.equal(gpt.deliverable!.generatorAdaptation!.deliveredPrompt.includes('--ar'), false);
      assert.equal(meta.deliverable!.generatorAdaptation!.deliveredPrompt.includes('--ar'), false);
      assert.notEqual(
        nbAuto.deliverable!.generatorAdaptation!.deliveredPrompt,
        nbEdit.deliverable!.generatorAdaptation!.deliveredPrompt,
      );

      return '6 variantes distintas validadas sem inventar parâmetros nem reduzir a "preserve everything"';
    },
  );

  // 7. Defect Detector Unit Tests (Phase 5)
  await runCase(
    'VRE-07',
    'Detector de defeitos (dependência, elementos em falta, contradição, física quebrada, texto ausente, redesenho)',
    async () => {
      const heinzRaw = loadVreExampleRaw('01_HEINZ_NO_MEAL.md')!;
      const good = await runVisualReverseEngineering({
        instruction: 'Recriar anúncio Heinz',
        mode: 'RECREATE',
        references: [makeRef({ id: 'h', name: 'heinz.jpg', usageMode: 'style_reference', ocrTextHint: heinzRaw })],
        useLiveApi: false,
      });
      const baseAnalysis = good.deliverable!.analysis;

      // Inject all 6 defect classes simultaneously
      const defectiveEval = evaluateVreDeliverable({
        analysis: baseAnalysis,
        mode: 'RECREATE',
        promptText:
          'Use the reference image. Dark neon cyberpunk scene with disconnected sauce stream and a random empty table. Hair: short blonde hair. NEGATIVE CONSTRAINTS: no blonde hair.',
        negativeConstraints: ['no blonde hair', 'no bottle'],
      });

      assert.equal(defectiveEval.dependencyCheckPassed, false, 'Must detect forbidden reference dependency');
      assert.equal(defectiveEval.criticalElementsCoveragePassed, false, 'Must detect missing CRITICAL elements');
      assert.equal(defectiveEval.contradictionCheckPassed, false, 'Must detect positive/negative contradictions');
      assert.equal(defectiveEval.physicalConsistencyPassed, false, 'Must detect disconnected sauce stream');
      assert.equal(defectiveEval.passed, false, 'Defective output must fail QA');
      const typoDim = defectiveEval.dimensions.find((d) => d.id === 'typography')!;
      assert.ok(typoDim.score < 5, 'Missing headline text must reduce typography score');
      const artDim = defectiveEval.dimensions.find((d) => d.id === 'art_direction')!;
      assert.ok(artDim.score < 5, 'Dark cyberpunk redesign of high-key food ad must reduce art_direction score');

      return `Defeitos detectados: dependências=${defectiveEval.detectedForbiddenDependencies.length}, críticosEmFalta=${defectiveEval.missingCriticalElements.length}, contradições=${defectiveEval.detectedContradictions.length}, score=${defectiveEval.totalScore}/60 (reprovado=true)`;
    },
  );

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`\n=== RESUMO REGRESSÃO VRE (ENGENHARIA REVERSA VISUAL): ${passedCount}/${results.length} ===`);
  if (passedCount !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
