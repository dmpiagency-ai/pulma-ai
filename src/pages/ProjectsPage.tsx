import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, ArrowUpRight, Copy, Check, FolderOpen } from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { getPlatformById } from '../data/platforms';
import { StudioImage } from '../components/ui/StudioImage';

const CAPABILITY_BADGE: Record<string, string> = {
  'commercial-ad-design': 'Publicidade Comercial',
  'visual-reverse-engineering': 'Engenharia Reversa',
  'animation-engineering': 'Animação / Vídeo',
  'creative-shortcuts': 'Atalho Criativo',
};

export function ProjectsPage() {
  const { projects, platforms, deleteProject, recordHistoryEvent, notify } = usePulma();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const realProjects = projects.filter((p) => !p.isDemo);

  const handleCopyPrompt = async (proj: (typeof realProjects)[number]) => {
    const text =
      proj.animationDeliverable?.compiledPrompt ||
      proj.shortcutDeliverable?.compiledPrompt.promptText ||
      proj.vreDeliverable?.generatorAdaptation?.deliveredPrompt ||
      proj.pipelineDeliverable?.compiledPrompt.promptText ||
      proj.creativeBrief ||
      '';
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedId(proj.id);
    notify('Prompt copiado', 'Pronto para colar na plataforma externa.', 'success');
    const platName = getPlatformById(platforms, proj.platformId).name;
    void recordHistoryEvent({
      actionType: 'prompt_copied',
      title: `Copiado: ${proj.name}`,
      capabilityUsed: proj.routedCapability || 'commercial-ad-design',
      targetAdapterName: platName,
      executionMode: proj.executionMode || 'deterministic_specialist_compiler',
      projectId: proj.id,
      promptPreview: text.slice(0, 220),
      fullPromptText: text,
    });
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-5 pb-12 md:px-8 md:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F6F6F4] md:text-3xl">
            Projectos
          </h1>
          <p className="mt-1 text-sm text-[#A4A7AD]">
            Apenas os teus projectos reais guardados ({realProjects.length}). Sem registos fictícios.
          </p>
        </div>

        <Link
          to="/criar"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#FF681C] px-4 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
        >
          <Plus className="h-4 w-4" />
          <span>Novo projecto</span>
        </Link>
      </div>

      {realProjects.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#303238] bg-[#151619] px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#303238] bg-[#1C1E22] text-[#FF9B28]">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-[#F6F6F4]">
            Nenhum projecto guardado ainda
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#A4A7AD]">
            Submete uma ideia no Criar ou escolhe um método no Explorar. Todos os projectos compilados ficam guardados aqui.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/criar"
              className="rounded-full bg-[#FF681C] px-5 py-2.5 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
            >
              Ir para Criar
            </Link>
            <Link
              to="/explorar"
              className="rounded-full border border-[#303238] bg-[#1C1E22] px-5 py-2.5 text-xs font-bold text-[#F6F6F4] hover:border-[#FF681C]"
            >
              Explorar atalhos
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {realProjects.map((proj) => {
            const platform = getPlatformById(platforms, proj.platformId);
            const capLabel = CAPABILITY_BADGE[proj.routedCapability || 'commercial-ad-design'] || 'Especialista';
            return (
              <article
                key={proj.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-[#303238] bg-[#1C1E22]"
              >
                <Link to={`/projecto/${proj.id}`} className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0E10]">
                  <StudioImage
                    src={proj.thumbnailUrl || '/media/packs/pack-ai-art-director.png'}
                    alt={proj.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1E22] via-transparent to-transparent" />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0D0E10]/85 px-2.5 py-0.5 text-[10px] font-bold text-[#FF9B28] backdrop-blur">
                    {capLabel}
                  </span>
                </Link>

                <div className="flex flex-1 flex-col p-4">
                  <Link to={`/projecto/${proj.id}`}>
                    <h2 className="line-clamp-1 text-sm font-extrabold text-[#F6F6F4] hover:text-[#FF9B28]">
                      {proj.name}
                    </h2>
                  </Link>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#A4A7AD]">
                    {proj.intention}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] text-[#A4A7AD]">
                    <span className="rounded-md bg-[#151619] px-2 py-0.5 font-semibold text-[#F6F6F4]/90">
                      {platform.name}
                    </span>
                    <span className="rounded-md bg-[#151619] px-2 py-0.5 pulma-mono">
                      {proj.format}
                    </span>
                    <span className="rounded-md bg-[#151619] px-2 py-0.5">
                      {proj.references.length} anexo(s)
                    </span>
                  </div>
                  <p className="mt-2 text-[10px] text-[#A4A7AD]/80">
                    {new Date(proj.updatedAt).toLocaleString('pt-MZ', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>

                  <div className="mt-auto flex items-center gap-2 pt-3.5">
                    <Link
                      to={`/projecto/${proj.id}`}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#FF681C] px-3 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
                    >
                      <span>Abrir</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt(proj)}
                      className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#151619] text-[#F6F6F4] hover:border-[#FF681C]"
                      aria-label="Copiar prompt"
                    >
                      {copiedId === proj.id ? <Check className="h-3.5 w-3.5 text-[#FF9B28]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteProject(proj.id)}
                      className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#151619] text-[#A4A7AD] hover:border-red-500/50 hover:text-red-400"
                      aria-label="Eliminar projecto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
