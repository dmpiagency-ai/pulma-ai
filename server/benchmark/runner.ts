import { BENCHMARK_SCENARIOS, type BenchmarkScenario } from './scenarios';
import { runPulmaVideoDirector } from '../engine/videoDirector';
import type { VideoDirectorDeliverable } from '../../src/schemas/videoDirectorSchema';

export interface BenchmarkScenarioResult {
  scenarioId: string;
  title: string;
  category: BenchmarkScenario['category'];
  passed: boolean;
  schemaValid: boolean;
  validationErrors: string[];
  deterministicScore: number;
  missingRequirements: string[];
  checksPassed: number;
  checksTotal: number;
  missingQuestionsCount: number;
  stopMotionSpecPresent: boolean;
  adaptersDiffer: boolean;
  durationMs: number;
  deliverable?: VideoDirectorDeliverable;
}

export interface BenchmarkSuiteSummary {
  executedAt: string;
  executionMode: 'deterministic_dev_engine' | 'gemini_live';
  totalScenarios: number;
  passedScenarios: number;
  failedScenarios: number;
  schemaValidCount: number;
  averageDeterministicScore: number;
  results: BenchmarkScenarioResult[];
}

export async function runSingleBenchmarkScenario(
  scenario: BenchmarkScenario,
  includeDeliverable = true,
): Promise<BenchmarkScenarioResult> {
  const start = Date.now();
  const refs = scenario.referenceRoles.map((r, i) => ({
    id: `${scenario.id}-ref-${i + 1}`,
    name: `referencia-${i + 1}.png`,
    dataUrl: '',
    role: r.role,
    description: r.description,
    extractedColors: r.hexColors ?? ['#0D0E10', '#FF681C', '#FF9B28', '#A4A7AD'],
    contrastLabel: 'Alto contraste (Chiaroscuro)',
    aspectLabel: scenario.format,
  }));

  const run = await runPulmaVideoDirector({
    projectId: `bench-${scenario.id}`,
    projectName: scenario.title,
    frontendSpecialistId: scenario.frontendSpecialistId,
    objective: scenario.objective,
    intention: scenario.userInput,
    answers: scenario.answers ?? {},
    references: refs,
    primaryPlatformId: scenario.platformId,
    format: scenario.format,
    durationSec: scenario.durationSec,
    sceneCount: scenario.sceneCount,
    useLiveApi: false,
  });

  const durationMs = Date.now() - start;

  if (!run.valid || !run.deliverable) {
    return {
      scenarioId: scenario.id,
      title: scenario.title,
      category: scenario.category,
      passed: false,
      schemaValid: false,
      validationErrors: run.validationErrors ?? ['Falha desconhecida de validação Zod.'],
      deterministicScore: 0,
      missingRequirements: ['Saída válida conforme VideoDirectorDeliverableSchema'],
      checksPassed: 0,
      checksTotal: 10,
      missingQuestionsCount: 0,
      stopMotionSpecPresent: false,
      adaptersDiffer: false,
      durationMs,
    };
  }

  const d = run.deliverable;
  const missingRequirements: string[] = [];

  if (scenario.expectStopMotionSpec && !d.stopMotionSpec) {
    missingRequirements.push('stopMotionSpec obrigatório em modo Stop-Motion não foi gerado.');
  }
  if (
    scenario.expectMissingInfoQuestions &&
    d.qualityAssessment.missingInformationQuestions.length === 0
  ) {
    missingRequirements.push('Era esperado que o motor identificasse perguntas de informação em falta.');
  }

  const veoSample = d.modelSpecificInstructions['google-flow-veo']?.videoPrompts[0]?.compiledPrompt ?? '';
  const nbSample = d.modelSpecificInstructions['nano-banana']?.imagePrompts[0]?.compiledPrompt ?? '';
  const gptSample = d.modelSpecificInstructions['gpt-image']?.imagePrompts[0]?.compiledPrompt ?? '';
  const adaptersDiffer =
    Boolean(veoSample) &&
    Boolean(nbSample) &&
    Boolean(gptSample) &&
    veoSample !== nbSample &&
    veoSample !== gptSample &&
    nbSample !== gptSample;
  if (!adaptersDiffer) {
    missingRequirements.push('Adaptadores de modelo produziram prompts demasiado idênticos.');
  }

  if (d.qualityAssessment.bannedPhrasesFound.length > 0) {
    missingRequirements.push(
      `Frases vagas banidas detectadas: ${d.qualityAssessment.bannedPhrasesFound.join(', ')}`,
    );
  }

  const failedChecks = d.qualityAssessment.checks.filter((c) => !c.passed);
  for (const fc of failedChecks) {
    missingRequirements.push(`${fc.id}: ${fc.details}`);
  }

  const passed = d.qualityAssessment.passed && missingRequirements.length === 0;

  return {
    scenarioId: scenario.id,
    title: scenario.title,
    category: scenario.category,
    passed,
    schemaValid: true,
    validationErrors: [],
    deterministicScore: d.qualityAssessment.deterministicScore,
    missingRequirements,
    checksPassed: d.qualityAssessment.checks.filter((c) => c.passed).length,
    checksTotal: d.qualityAssessment.checks.length,
    missingQuestionsCount: d.qualityAssessment.missingInformationQuestions.length,
    stopMotionSpecPresent: Boolean(d.stopMotionSpec),
    adaptersDiffer,
    durationMs,
    deliverable: includeDeliverable ? d : undefined,
  };
}

export async function runBenchmarkSuite(options?: {
  scenarioId?: string;
  includeDeliverables?: boolean;
}): Promise<BenchmarkSuiteSummary> {
  const targets = options?.scenarioId
    ? BENCHMARK_SCENARIOS.filter((s) => s.id === options.scenarioId)
    : BENCHMARK_SCENARIOS;

  const results: BenchmarkScenarioResult[] = [];
  for (const s of targets) {
    results.push(await runSingleBenchmarkScenario(s, Boolean(options?.includeDeliverables)));
  }

  const passedScenarios = results.filter((r) => r.passed).length;
  const schemaValidCount = results.filter((r) => r.schemaValid).length;
  const avg =
    results.length > 0
      ? Math.round(results.reduce((sum, r) => sum + r.deterministicScore, 0) / results.length)
      : 0;

  return {
    executedAt: new Date().toISOString(),
    executionMode: 'deterministic_dev_engine',
    totalScenarios: results.length,
    passedScenarios,
    failedScenarios: results.length - passedScenarios,
    schemaValidCount,
    averageDeterministicScore: avg,
    results,
  };
}
