import { runBenchmarkSuite } from './runner';

async function main() {
  const summary = await runBenchmarkSuite({ includeDeliverables: false });
  console.log('=== PULMA VIDEO DIRECTOR — BENCHMARK DE VALIDAÇÃO ===');
  console.log(`Data: ${summary.executedAt}`);
  console.log(`Modo: ${summary.executionMode}`);
  console.log(`Total de cenários: ${summary.totalScenarios}`);
  console.log(`Zod schema válidos: ${summary.schemaValidCount}/${summary.totalScenarios}`);
  console.log(`Aprovados (rubrica + QC): ${summary.passedScenarios}/${summary.totalScenarios}`);
  console.log(`Falhados: ${summary.failedScenarios}`);
  console.log(`Pontuação média determinística: ${summary.averageDeterministicScore}/100`);
  console.log('-----------------------------------------------------');
  for (const r of summary.results) {
    const tag = r.passed ? 'PASS' : 'FAIL';
    console.log(
      `[${tag}] ${r.scenarioId} | ${r.category} | ${r.title} | Score ${r.deterministicScore}/100 | Qs=${r.missingQuestionsCount} | SM=${r.stopMotionSpecPresent ? 'SIM' : 'NAO'} | Diff=${r.adaptersDiffer ? 'SIM' : 'NAO'}`,
    );
    if (r.missingRequirements.length > 0) {
      for (const m of r.missingRequirements) {
        console.log(`   -> ${m}`);
      }
    }
    if (r.validationErrors.length > 0) {
      for (const e of r.validationErrors) {
        console.log(`   ! Zod: ${e}`);
      }
    }
  }
  if (summary.failedScenarios > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
