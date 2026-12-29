import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Plus,
  Trash2,
  ArrowUpRight,
  Copy,
  Check,
  FolderOpen,
  Compass,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  List,
  ChevronRight,
} from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { getPlatformById } from '../data/platforms';
import { StudioImage } from '../components/ui/StudioImage';
import { AspectRatioIcon } from '../components/ui/AspectRatioIcon';
import { EASE_SETTLE, SPRING_SNAPPY, SegmentedToggle } from '../components/ui/MotionPrimitives';
import { triggerHaptic } from '../utils/haptics';

type ProjectFilter = 'all' | 'image' | 'video';
type ProjectViewMode = 'grid' | 'list';

export function ProjectsPage() {
  const { projects, platforms, deleteProject, recordHistoryEvent, notify } = usePulma();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [viewMode, setViewMode] = useState<ProjectViewMode>('grid');

  const realProjects = useMemo(() => projects.filter((p) => !p.isDemo), [projects]);

  const filteredProjects = useMemo(() => {
    if (filter === 'all') return realProjects;
    return realProjects.filter((proj) => {
      const plat = getPlatformById(platforms, proj.platformId);
      return plat.category === filter;
    });
  }, [realProjects, platforms, filter]);

  const handleCopyPrompt = async (proj: (typeof realProjects)[number]) => {
    const text =
      proj.animationDeliverable?.compiledPrompt ||
      proj.shortcutDeliverable?.compiledPrompt.promptText ||
      proj.vreDeliverable?.generatorAdaptation?.deliveredPrompt ||
      proj.pipelineDeliverable?.compiledPrompt.promptText ||
      proj.creativeBrief ||
      '';
    if (!text) return;
    triggerHaptic('success');
    await navigator.clipboard.writeText(text);
    setCopiedId(proj.id);
    notify('Copiado', 'Pronto a usar na tua ferramenta de criação.', 'success');
    const platName = getPlatformById(platforms, proj.platformId).name;
    void recordHistoryEvent({
      actionType: 'prompt_copied',
      title: proj.name,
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
            As tuas criações guardadas.
          </p>
        </div>

        <motion.div whileTap={{ scale: 0.95 }} transition={SPRING_SNAPPY}>
          <Link
            to="/criar"
            onClick={() => triggerHaptic('medium')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#FF681C] px-4 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835] pulma-ember-ring"
          >
            <Plus className="h-4 w-4" />
            <span>Criar novo</span>
          </Link>
        </motion.div>
      </div>

      {/* Filter & View Switcher Bar */}
      {realProjects.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
          <SegmentedToggle<ProjectFilter>
            layoutId="projects-filter"
            ariaLabel="Filtrar projectos"
            compact
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'image', label: 'Imagem', icon: <ImageIcon className="h-3.5 w-3.5" /> },
              { value: 'video', label: 'Vídeo', icon: <Film className="h-3.5 w-3.5" /> },
            ]}
          />

          <SegmentedToggle<ProjectViewMode>
            layoutId="projects-view-mode"
            ariaLabel="Modo de lista"
            compact
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'grid', label: 'Grade', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
              { value: 'list', label: 'Lista', icon: <List className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>
      )}

      {realProjects.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#303238] bg-[#151619] px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD]">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-[#F6F6F4]">
            Ainda sem projectos
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#A4A7AD]">
            Cria algo novo ou escolhe um estilo no Explorar. Tudo o que criares fica guardado aqui.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/criar"
              onClick={() => triggerHaptic('medium')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FF681C] px-5 py-2.5 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835] tap-press"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Começar a criar</span>
            </Link>
            <Link
              to="/explorar"
              onClick={() => triggerHaptic('light')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#303238] bg-[#1C1E22] px-5 py-2.5 text-xs font-bold text-[#F6F6F4] hover:border-[#474A52] tap-press"
            >
              <Compass className="h-3.5 w-3.5 text-[#A4A7AD]" />
              <span>Ver estilos</span>
            </Link>
          </div>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[#303238] bg-[#151619] px-5 py-12 text-center">
          <p className="text-sm font-bold text-[#F6F6F4]">Nenhum projecto nesta categoria</p>
          <p className="mt-1 text-xs text-[#A4A7AD]">Muda o filtro acima para ver todas as tuas criações.</p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {viewMode === 'grid' ? (
            <motion.div
              key={`grid-${filter}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_SETTLE }}
              className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3"
            >
              {filteredProjects.map((proj) => {
                const platform = getPlatformById(platforms, proj.platformId);
                return (
                  <article
                    key={proj.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#303238] bg-[#1C1E22] transition-colors hover:border-[#474A52] tap-card sm:rounded-3xl"
                  >
                    <Link
                      to={`/projecto/${proj.id}`}
                      onClick={() => triggerHaptic('light')}
                      className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0E10]"
                    >
                      <StudioImage
                        src={proj.thumbnailUrl || '/media/packs/pack-ai-art-director.png'}
                        alt={proj.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1C1E22] via-transparent to-transparent" />
                    </Link>

                    <div className="flex flex-1 flex-col p-3 sm:p-4">
                      <Link to={`/projecto/${proj.id}`} onClick={() => triggerHaptic('light')}>
                        <h2 className="line-clamp-1 text-xs font-extrabold text-[#F6F6F4] sm:text-sm">
                          {proj.name}
                        </h2>
                      </Link>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#A4A7AD] sm:text-[11px]">
                        <span className="truncate font-medium text-[#F6F6F4]/85">
                          {platform.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 pulma-mono">
                          <AspectRatioIcon ratio={proj.format} className="h-3 w-3 text-[#A4A7AD]" />
                          <span>{proj.format}</span>
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-[#A4A7AD]/75 tabular-nums sm:text-[11px]">
                        {new Date(proj.updatedAt).toLocaleString('pt-MZ', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>

                      <div className="mt-auto flex items-center gap-1.5 pt-3">
                        <Link
                          to={`/projecto/${proj.id}`}
                          onClick={() => triggerHaptic('light')}
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#FF681C] px-2.5 py-1.5 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#ff7835] tap-press sm:text-xs"
                        >
                          <span>Abrir</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          transition={SPRING_SNAPPY}
                          onClick={() => void handleCopyPrompt(proj)}
                          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#151619] text-[#F6F6F4] hover:border-[#474A52]"
                          aria-label="Copiar"
                        >
                          {copiedId === proj.id ? (
                            <Check className="h-3.5 w-3.5 text-[#FF9B28]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-[#A4A7AD]" />
                          )}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          transition={SPRING_SNAPPY}
                          onClick={() => {
                            triggerHaptic('medium');
                            void deleteProject(proj.id);
                          }}
                          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#151619] text-[#A4A7AD] hover:border-red-500/50 hover:text-red-400"
                          aria-label="Eliminar projecto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </motion.button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key={`list-${filter}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_SETTLE }}
              className="mt-5 overflow-hidden rounded-3xl border border-[#303238] bg-[#151619] divide-y divide-[#303238]/60"
            >
              {filteredProjects.map((proj) => {
                const platform = getPlatformById(platforms, proj.platformId);
                return (
                  <div
                    key={proj.id}
                    className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[#1C1E22]/80"
                  >
                    <Link
                      to={`/projecto/${proj.id}`}
                      onClick={() => triggerHaptic('light')}
                      className="flex min-w-0 flex-1 items-center gap-3 tap-press"
                    >
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#0D0E10]">
                        <StudioImage
                          src={proj.thumbnailUrl || '/media/packs/pack-ai-art-director.png'}
                          alt={proj.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-sm font-extrabold text-[#F6F6F4]">
                          {proj.name}
                        </h2>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#A4A7AD]">
                          <span>{platform.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 pulma-mono">
                            <AspectRatioIcon ratio={proj.format} className="h-3 w-3" />
                            <span>{proj.format}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {new Date(proj.updatedAt).toLocaleString('pt-MZ', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                        </div>
                      </div>
                    </Link>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => void handleCopyPrompt(proj)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:text-[#F6F6F4]"
                        aria-label="Copiar"
                      >
                        {copiedId === proj.id ? (
                          <Check className="h-3.5 w-3.5 text-[#FF9B28]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => {
                          triggerHaptic('medium');
                          void deleteProject(proj.id);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:border-red-500/50 hover:text-red-400"
                        aria-label="Eliminar projecto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </motion.button>
                      <Link
                        to={`/projecto/${proj.id}`}
                        onClick={() => triggerHaptic('light')}
                        aria-label={`Abrir ${proj.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[#A4A7AD] hover:text-[#F6F6F4] tap-press"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
