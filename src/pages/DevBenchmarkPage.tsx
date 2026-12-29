import { useEffect, useMemo, useState } from 'react';
import {
  Play,
  CheckCircle2,
  XCircle,
  Loader2,
  Database,
  MessageSquarePlus,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import type { VideoDirectorDeliverable } from '../schemas/videoDirectorSchema';

interface BenchmarkScenarioLite {
  id: string;
  title: string;
  category: string;
  frontendSpecialistId: string;
  objective: string;
  userInput: string;
  platformId: string;
  format: string;
  durationSec: number;
  sceneCount: number;
  expectedProductionRequirements: string[];
  essentialConstraints: string[];
  rubricChecklist: string[];
  expectStopMotionSpec: boolean;
  expectMissingInfoQuestions?: boolean;
}

interface BenchmarkResult {
  scenarioId: string;
  title: string;
  category: string;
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

interface FeedbackEntry {
  scenarioId: string;
  reviewer: string;
  verdict: 'aprovado' | 'requer_ajuste' | 'reprovado';
  rating: number;
  notes: string;
  updatedAt: string;
}

interface DomainSummary {
  domainId: string;
  domainName: string;
  version: string;
  sourceNotice: string;
  instructionsCount: number;
  principlesCount: number;
  constraintsCount: number;
  examplesCount: number;
}

export function DevBenchmarkPage() {
  const { notify } = usePulma();
  const [scenarios, setScenarios] = useState<BenchmarkScenarioLite[]>([]);
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [results, setResults] = useState<Record<string, BenchmarkResult>>({});
  const [feedback, setFeedback] = useState<Record<string, FeedbackEntry>>({});
  const [runningAll, setRunningAll] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('Todos');
  const [adapterView, setAdapterView] = useState<'google-flow-veo' | 'nano-banana' | 'gpt-image'>('google-flow-veo');
  const [reviewerName, setReviewerName] = useState('Director Criativo');
  const [verdict, setVerdict] = useState<FeedbackEntry['verdict']>('aprovado');
  const [rating, setRating] = useState(4);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const [scResp, knResp] = await Promise.all([
          fetch('/api/dev/benchmark/scenarios'),
          fetch('/api/specialist/knowledge'),
        ]);
        if (scResp.ok) {
          const data = await scResp.json();
          setScenarios(data.scenarios || []);
          setFeedback(data.feedback || {});
          if (data.scenarios?.length) setSelectedId(data.scenarios[0].id);
        }
        if (knResp.ok) {
          const kn = await knResp.json();
          setDomains(kn.domains || []);
        }
      } catch {
        notify('Erro ao carregar benchmark', 'Verifica se o servidor está activo.', 'warning');
      }
    }
    load();
  }, [notify]);

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(scenarios.map((s) => s.category)))],
    [scenarios],
  );

  const filteredScenarios = useMemo(
    () => (categoryFilter === 'Todos' ? scenarios : scenarios.filter((s) => s.category === categoryFilter)),
    [scenarios, categoryFilter],
  );

  const summary = useMemo(() => {
    const vals = Object.values(results);
    const total = vals.length;
    const passed = vals.filter((v) => v.passed).length;
    const avg = total > 0 ? Math.round(vals.reduce((acc, v) => acc + v.deterministicScore, 0) / total) : 0;
    return { total, passed, failed: total - passed, avg };
  }, [results]);

  const runAll = async () => {
    setRunningAll(true);
    try {
      const resp = await fetch('/api/dev/benchmark/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includeDeliverables: false }),
      });
      if (!resp.ok) throw new Error();
      const data = await resp.json();
      const map: Record<string, BenchmarkResult> = {};
      for (const r of data.results as BenchmarkResult[]) {
        map[r.scenarioId] = r;
      }
      setResults((prev) => ({ ...prev, ...map }));
      notify(
        'Benchmark concluído',
        `${data.passedScenarios}/${data.totalScenarios} cenários aprovados (média ${data.averageDeterministicScore}/100).`,
        data.failedScenarios === 0 ? 'success' : 'warning',
      );
    } catch {
      notify('Falha ao correr benchmark', 'Erro no servidor.', 'warning');
    } finally {
      setRunningAll(false);
    }
  };

  const runOne = async (scenarioId: string) => {
    setRunningId(scenarioId);
    setSelectedId(scenarioId);
    try {
      const resp = await fetch('/api/dev/benchmark/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId, includeDeliverables: true }),
      });
      if (!resp.ok) throw new Error();
      const data = await resp.json();
      const res = (data.results as BenchmarkResult[])[0];
      if (res) {
        setResults((prev) => ({ ...prev, [scenarioId]: res }));
        notify(
          `${scenarioId}: ${res.passed ? 'Aprovado' : 'Falhou'}`,
          `Score determinístico ${res.deterministicScore}/100`,
          res.passed ? 'success' : 'warning',
        );
      }
    } finally {
      setRunningId(null);
    }
  };

  const saveFeedback = async () => {
    if (!selectedId) return;
    try {
      const resp = await fetch('/api/dev/benchmark/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: selectedId, reviewer: reviewerName, verdict, rating, notes }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setFeedback((prev) => ({ ...prev, [selectedId]: data.entry }));
        setNotes('');
        notify('Feedback guardado', `Registado para ${selectedId}.`, 'success');
      }
    } catch {
      notify('Erro ao guardar feedback', 'Tenta novamente.', 'warning');
    }
  };

  const selectedScenario = scenarios.find((s) => s.id === selectedId);
  const selectedResult = selectedId ? results[selectedId] : undefined;
  const selectedFeedback = selectedId ? feedback[selectedId] : undefined;

  return (
    <div className="space-y-6 px-4 pt-5 pb-12 md:px-8 md:pt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF681C]/15 px-2.5 py-0.5 pulma-mono text-[10px] font-bold tracking-widest text-[#FF9B28] uppercase">
            Desenvolvimento · Validação Interna
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#F6F6F4] md:text-3xl">
            Laboratório PULMA VIDEO DIRECTOR
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#A4A7AD]">
            Suite de {scenarios.length} cenários de avaliação real (validação Zod, 10 controlos determinísticos, comparação de adaptadores e feedback humano persistido). Nenhuma pontuação é inventada.
          </p>
        </div>

        <button
          type="button"
          onClick={runAll}
          disabled={runningAll}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FF681C] px-5 py-3 text-xs font-extrabold text-[#F6F6F4] hover:bg-[#ff7835] disabled:opacity-60 pulma-ember-ring"
        >
          {runningAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {runningAll ? 'A executar 32 cenários...' : `Executar todos (${scenarios.length})`}
        </button>
      </div>

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Cenários carregados', String(scenarios.length)],
          ['Executados', String(summary.total)],
          ['Aprovados (QC + Zod)', summary.total ? `${summary.passed}/${summary.total}` : '—'],
          ['Média determinística', summary.total ? `${summary.avg}/100` : '—'],
        ].map(([label, val]) => (
          <div key={label} className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5">
            <p className="pulma-mono text-[10px] tracking-widest text-[#A4A7AD] uppercase">{label}</p>
            <p className="mt-1 text-xl font-extrabold text-[#F6F6F4]">{val}</p>
          </div>
        ))}
      </div>

      {/* 10 Modular Knowledge Domains */}
      <section className="rounded-3xl border border-[#303238] bg-[#151619] p-4">
        <div className="mb-3 flex items-center gap-2">
          <Database className="h-4 w-4 text-[#FF681C]" />
          <h2 className="text-sm font-extrabold text-[#F6F6F4]">
            Arquitectura de Conhecimento Modular ({domains.length} domínios independentes)
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {domains.map((d) => (
            <div key={d.domainId} className="rounded-xl border border-[#303238] bg-[#1C1E22] p-2.5">
              <p className="text-xs font-bold text-[#F6F6F4]">{d.domainName}</p>
              <p className="mt-0.5 pulma-mono text-[10px] text-[#FF9B28]">
                v{d.version} · {d.principlesCount}p / {d.constraintsCount}r
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Category Filter */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategoryFilter(c)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
              categoryFilter === c
                ? 'border-[#FF681C] bg-[#FF681C]/15 text-[#F6F6F4]'
                : 'border-[#303238] bg-[#1C1E22] text-[#A4A7AD]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Main Split: Scenarios List + Detailed Inspector */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-2 xl:col-span-5">
          {filteredScenarios.map((sc) => {
            const res = results[sc.id];
            const fb = feedback[sc.id];
            const active = sc.id === selectedId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setSelectedId(sc.id)}
                className={`w-full rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#FF681C] bg-[#1C1E22]'
                    : 'border-[#303238] bg-[#151619] hover:border-[#474a52]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="pulma-mono text-[10px] text-[#FF9B28]">
                      {sc.id} · {sc.category}
                    </span>
                    <h3 className="mt-0.5 truncate text-xs font-extrabold text-[#F6F6F4]">{sc.title}</h3>
                  </div>
                  {res ? (
                    res.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                    )
                  ) : (
                    <span className="rounded bg-[#24272C] px-1.5 py-0.5 pulma-mono text-[9px] text-[#A4A7AD]">
                      Pendente
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[#A4A7AD]">
                  <span>{sc.platformId}</span>
                  <span>· {sc.format}</span>
                  {res && <span className="font-bold text-[#F6F6F4]">Score {res.deterministicScore}/100</span>}
                  {fb && (
                    <span className="rounded bg-[#FF681C]/15 px-1.5 py-0.5 text-[#FF9B28]">
                      Rev: {fb.verdict} ({fb.rating}/5)
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="xl:col-span-7">
          {selectedScenario && (
            <div className="sticky top-6 space-y-5 rounded-3xl border border-[#303238] bg-[#1C1E22] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#303238] pb-4">
                <div>
                  <p className="pulma-mono text-[10px] text-[#FF9B28] uppercase">
                    {selectedScenario.id} · {selectedScenario.category}
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold text-[#F6F6F4]">{selectedScenario.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#A4A7AD]">{selectedScenario.userInput}</p>
                </div>
                <button
                  type="button"
                  disabled={runningId === selectedScenario.id}
                  onClick={() => runOne(selectedScenario.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FF681C] px-4 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
                >
                  {runningId === selectedScenario.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  Executar & inspeccionar
                </button>
              </div>

              {!selectedResult ? (
                <div className="rounded-2xl border border-dashed border-[#303238] bg-[#151619] p-6 text-center text-xs text-[#A4A7AD]">
                  <Layers className="mx-auto h-6 w-6 text-[#FF681C]" />
                  <p className="mt-2">Clica em “Executar & inspeccionar” para gerar a saída real validada com Zod e comparar os adaptadores.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2.5 py-1 font-bold ${selectedResult.passed ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                      {selectedResult.passed ? 'APROVADO' : 'REPROVADO'} ({selectedResult.deterministicScore}/100)
                    </span>
                    <span className="rounded-full bg-[#151619] px-2.5 py-1 pulma-mono text-[10px] text-[#F6F6F4]">
                      Zod: {selectedResult.schemaValid ? 'Válido' : 'Inválido'}
                    </span>
                    <span className="rounded-full bg-[#151619] px-2.5 py-1 pulma-mono text-[10px] text-[#FF9B28]">
                      Stop-Motion: {selectedResult.stopMotionSpecPresent ? '8/8' : 'N/A'}
                    </span>
                    <span className="rounded-full bg-[#151619] px-2.5 py-1 pulma-mono text-[10px] text-[#A4A7AD]">
                      {selectedResult.durationMs}ms
                    </span>
                  </div>

                  {selectedResult.missingRequirements.length > 0 && (
                    <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
                      <p className="flex items-center gap-1.5 font-bold">
                        <AlertTriangle className="h-3.5 w-3.5" /> Requisitos em falta / falhas:
                      </p>
                      <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                        {selectedResult.missingRequirements.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedResult.deliverable && (
                    <>
                      {/* Quality Checks */}
                      <div className="space-y-1.5">
                        <p className="pulma-mono text-[10px] tracking-widest text-[#FF9B28] uppercase">
                          10 Controlos Determinísticos
                        </p>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {selectedResult.deliverable.qualityAssessment.checks.map((ck) => (
                            <div
                              key={ck.id}
                              className="flex items-start gap-2 rounded-xl border border-[#303238] bg-[#151619] p-2 text-[11px]"
                            >
                              {ck.passed ? (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              ) : (
                                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                              )}
                              <div>
                                <p className="font-semibold text-[#F6F6F4]">{ck.label}</p>
                                <p className="text-[10px] text-[#A4A7AD]">{ck.details}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {selectedResult.deliverable.qualityAssessment.missingInformationQuestions.length > 0 && (
                        <div className="rounded-2xl border border-[#FF9B28]/40 bg-[#FF681C]/10 p-3 text-xs">
                          <p className="font-bold text-[#FF9B28]">Perguntas de informação em falta accionadas:</p>
                          <ul className="mt-1 list-disc pl-4 text-[#F6F6F4]">
                            {selectedResult.deliverable.qualityAssessment.missingInformationQuestions.map((q) => (
                              <li key={q.id}>{q.question}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Model Adapter Diff Viewer */}
                      <div className="overflow-hidden rounded-2xl border border-[#303238] bg-[#0D0E10]">
                        <div className="flex flex-wrap gap-1.5 border-b border-[#303238] bg-[#151619] p-2.5">
                          {(['google-flow-veo', 'nano-banana', 'gpt-image'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setAdapterView(m)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                adapterView === m ? 'bg-[#FF681C] text-[#F6F6F4]' : 'bg-[#1C1E22] text-[#A4A7AD]'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                        <pre className="pulma-mono max-h-64 overflow-y-auto whitespace-pre-wrap p-3.5 text-[11px] leading-relaxed text-[#F6F6F4]/90">
                          {adapterView === 'google-flow-veo'
                            ? selectedResult.deliverable.modelSpecificInstructions['google-flow-veo']?.videoPrompts[0]?.compiledPrompt
                            : selectedResult.deliverable.modelSpecificInstructions[adapterView]?.imagePrompts[0]?.compiledPrompt}
                        </pre>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Human Reviewer Feedback Form (Persisted to server JSON) */}
              <div className="space-y-3 border-t border-[#303238] pt-4">
                <div className="flex items-center gap-2">
                  <MessageSquarePlus className="h-4 w-4 text-[#FF9B28]" />
                  <h3 className="text-xs font-extrabold text-[#F6F6F4]">Feedback do Revisor Humano</h3>
                </div>
                {selectedFeedback && (
                  <p className="rounded-xl bg-[#151619] px-3 py-2 text-[11px] text-[#A4A7AD]">
                    Última revisão por <strong className="text-[#F6F6F4]">{selectedFeedback.reviewer}</strong>: {selectedFeedback.verdict} ({selectedFeedback.rating}/5) — “{selectedFeedback.notes || 'Sem notas'}”
                  </p>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="Revisor"
                    className="rounded-xl border border-[#303238] bg-[#151619] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                  />
                  <select
                    value={verdict}
                    onChange={(e) => setVerdict(e.target.value as FeedbackEntry['verdict'])}
                    className="rounded-xl border border-[#303238] bg-[#151619] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                  >
                    <option value="aprovado">Aprovado</option>
                    <option value="requer_ajuste">Requer ajuste</option>
                    <option value="reprovado">Reprovado</option>
                  </select>
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="rounded-xl border border-[#303238] bg-[#151619] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>Nota {n}/5</option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observações críticas de qualidade criativa, continuidade ou adequação ao modelo..."
                  className="w-full rounded-xl border border-[#303238] bg-[#151619] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                />
                <button
                  type="button"
                  onClick={saveFeedback}
                  className="rounded-xl border border-[#FF681C]/50 bg-[#FF681C]/15 px-4 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#FF681C]/25"
                >
                  Guardar revisão humana
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
