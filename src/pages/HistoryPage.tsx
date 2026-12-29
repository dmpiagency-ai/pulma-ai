import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Copy, Check, Trash2, ArrowUpRight } from 'lucide-react';
import { usePulma } from '../context/PulmaContext';

const ACTION_LABELS: Record<string, string> = {
  prompt_compiled: 'Prompt compilado',
  prompt_copied: 'Prompt copiado',
  shortcut_template_copied: 'Template copiado',
  project_saved: 'Projecto guardado',
  project_deleted: 'Projecto eliminado',
};

const SOURCE_LABELS: Record<string, string> = {
  deterministic_specialist_compiler: 'Regras especialistas (sem API live)',
  gemini_live_multimodal: 'Gemini Live Multimodal',
  curated_template: 'Template da biblioteca',
};

export function HistoryPage() {
  const { history, clearHistory, notify } = usePulma();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleRecopy = async (id: string, text?: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    notify('Copiado novamente', 'Pronto para colar na ferramenta externa.', 'success');
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pt-5 pb-12 md:px-8 md:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F6F6F4] md:text-3xl">
            Histórico
          </h1>
          <p className="mt-1 text-sm text-[#A4A7AD]">
            Registo real das tuas acções e prompts compilados. Sem operações simuladas.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => void clearHistory()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#303238] bg-[#1C1E22] px-4 py-2 text-xs font-bold text-[#A4A7AD] hover:border-red-500/50 hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpar histórico</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#303238] bg-[#151619] px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#303238] bg-[#1C1E22] text-[#FF9B28]">
            <Clock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-[#F6F6F4]">
            Sem actividade registada
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#A4A7AD]">
            Quando compilares um prompt ou copiares um template, o registo real aparecerá aqui por ordem cronológica.
          </p>
          <Link
            to="/criar"
            className="mt-6 inline-block rounded-full bg-[#FF681C] px-5 py-2.5 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
          >
            Criar primeiro prompt
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {history.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl border border-[#303238] bg-[#1C1E22] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#FF681C]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#FF9B28]">
                      {ACTION_LABELS[item.actionType] || item.actionType}
                    </span>
                    <span className="rounded-full border border-[#303238] bg-[#151619] px-2.5 py-0.5 text-[10px] font-semibold text-[#F6F6F4]">
                      {item.targetAdapterName}
                    </span>
                    <span className="rounded-full border border-[#303238] bg-[#151619] px-2.5 py-0.5 text-[10px] text-[#A4A7AD]">
                      {SOURCE_LABELS[item.executionMode] || item.executionMode}
                    </span>
                  </div>
                  <h2 className="mt-2 text-sm font-extrabold text-[#F6F6F4]">{item.title}</h2>
                  <p className="mt-0.5 text-[10px] text-[#A4A7AD]">
                    {new Date(item.timestamp).toLocaleString('pt-MZ')}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {item.projectId && item.actionType !== 'project_deleted' && (
                    <Link
                      to={`/projecto/${item.projectId}`}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#303238] bg-[#151619] px-2.5 py-1 text-[11px] font-bold text-[#F6F6F4] hover:border-[#FF681C]"
                    >
                      <span>Abrir</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  )}
                  {(item.fullPromptText || item.promptPreview) && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleRecopy(item.id, item.fullPromptText || item.promptPreview)
                      }
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#24272C] px-2.5 py-1 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#303238]"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3 w-3 text-[#FF9B28]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedId === item.id ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  )}
                </div>
              </div>

              {item.promptPreview && (
                <p className="mt-2.5 line-clamp-2 rounded-xl border border-[#303238]/70 bg-[#151619] px-3 py-2 pulma-mono text-[11px] text-[#A4A7AD]">
                  {item.promptPreview}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
