import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  Copy,
  Check,
  Trash2,
  ArrowUpRight,
  Plus,
  ChevronDown,
  Sparkles,
  Bookmark,
} from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { formatFriendlyDestinationLabel } from '../data/platforms';
import { EASE_SETTLE, SPRING_SNAPPY } from '../components/ui/MotionPrimitives';
import { triggerHaptic } from '../utils/haptics';
import type { PulmaHistoryEntry } from '../types/pulma';

const ACTION_LABELS: Record<string, string> = {
  prompt_compiled: 'Criado',
  prompt_copied: 'Copiado',
  shortcut_template_copied: 'Estilo copiado',
  project_saved: 'Guardado',
  project_deleted: 'Eliminado',
};

function getDateBucketLabel(isoDate: string): string {
  const d = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDay) / 86_400_000);
  if (diffDays <= 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';
  if (diffDays <= 7) return 'Esta semana';
  return 'Anteriores';
}

export function HistoryPage() {
  const { history, clearHistory, notify } = usePulma();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const groupedHistory = useMemo(() => {
    const groups: { label: string; items: PulmaHistoryEntry[] }[] = [];
    const byLabel = new Map<string, PulmaHistoryEntry[]>();
    for (const item of history) {
      const label = getDateBucketLabel(item.timestamp);
      let list = byLabel.get(label);
      if (!list) {
        list = [];
        byLabel.set(label, list);
        groups.push({ label, items: list });
      }
      list.push(item);
    }
    return groups;
  }, [history]);

  const handleRecopy = async (id: string, text?: string) => {
    if (!text) return;
    triggerHaptic('success');
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    notify('Copiado', 'Pronto a usar novamente.', 'success');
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
            As tuas criações e cópias organizadas por dia.
          </p>
        </div>

        {history.length > 0 && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => {
              triggerHaptic('medium');
              void clearHistory();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#303238] bg-[#1C1E22] px-4 py-2 text-xs font-bold text-[#A4A7AD] hover:border-red-500/50 hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpar histórico</span>
          </motion.button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#303238] bg-[#151619] px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD]">
            <Clock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-[#F6F6F4]">
            Ainda sem actividade
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#A4A7AD]">
            Tudo o que criares ou copiares aparece aqui para voltares a usar quando quiseres.
          </p>
          <Link
            to="/criar"
            onClick={() => triggerHaptic('medium')}
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#FF681C] px-5 py-2.5 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835] tap-press"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Começar a criar</span>
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {groupedHistory.map((group) => (
            <section key={group.label} className="space-y-2">
              <h2 className="px-1 text-xs font-bold text-[#A4A7AD]">{group.label}</h2>
              <div className="overflow-hidden rounded-3xl border border-[#303238] bg-[#151619] divide-y divide-[#303238]/60">
                {group.items.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const ActionIcon =
                    item.actionType === 'project_saved'
                      ? Bookmark
                      : item.actionType === 'prompt_copied' || item.actionType === 'shortcut_template_copied'
                        ? Copy
                        : Sparkles;
                  const hasPreview = Boolean(item.promptPreview);

                  return (
                    <div key={item.id} className="transition-colors hover:bg-[#1C1E22]/60">
                      <div className="flex items-center gap-3 px-4 py-3.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD]">
                          <ActionIcon className="h-4 w-4" />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (!hasPreview) return;
                            triggerHaptic('light');
                            setExpandedId(isExpanded ? null : item.id);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <h3 className="truncate text-sm font-extrabold text-[#F6F6F4]">
                              {item.title}
                            </h3>
                            {hasPreview && (
                              <ChevronDown
                                className={`h-3.5 w-3.5 shrink-0 text-[#A4A7AD] transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180 text-[#F6F6F4]' : ''
                                }`}
                              />
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#A4A7AD]">
                            <span className="font-medium text-[#F6F6F4]/80">
                              {ACTION_LABELS[item.actionType] || 'Actividade'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatFriendlyDestinationLabel(item.targetAdapterName)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {new Date(item.timestamp).toLocaleTimeString('pt-MZ', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {item.projectId && item.actionType !== 'project_deleted' && (
                            <Link
                              to={`/projecto/${item.projectId}`}
                              onClick={() => triggerHaptic('light')}
                              aria-label="Abrir projecto"
                              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#303238] bg-[#1C1E22] px-2.5 text-[11px] font-bold text-[#F6F6F4] hover:border-[#474A52] tap-press"
                            >
                              <span className="hidden sm:inline">Abrir</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          )}
                          {(item.fullPromptText || item.promptPreview) && (
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.92 }}
                              transition={SPRING_SNAPPY}
                              onClick={() =>
                                void handleRecopy(item.id, item.fullPromptText || item.promptPreview)
                              }
                              aria-label="Copiar"
                              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#24272C] px-2.5 text-[11px] font-bold text-[#F6F6F4] hover:bg-[#303238]"
                            >
                              {copiedId === item.id ? (
                                <Check className="h-3.5 w-3.5 text-[#FF9B28]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5 text-[#A4A7AD]" />
                              )}
                              <span className="hidden sm:inline">
                                {copiedId === item.id ? 'Copiado' : 'Copiar'}
                              </span>
                            </motion.button>
                          )}
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {isExpanded && item.promptPreview && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2, ease: EASE_SETTLE }}
                            className="overflow-hidden px-4 pb-3.5"
                          >
                            <p className="rounded-xl border border-[#303238]/70 bg-[#0D0E10] px-3 py-2.5 pulma-mono text-[11px] leading-relaxed text-[#A4A7AD]">
                              {item.promptPreview}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
