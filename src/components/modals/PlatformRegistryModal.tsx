import { useState } from 'react';
import { X, Plus, Trash2, RotateCcw, Check } from 'lucide-react';
import { usePulma } from '../../context/PulmaContext';
import type { AspectRatioOption, ExternalPlatformCapability } from '../../types/pulma';

const ALL_RATIOS: AspectRatioOption[] = ['9:16', '4:5', '1:1', '16:9'];

export function PlatformRegistryModal() {
  const { platformModalOpen, setPlatformModalOpen, platforms, savePlatform, deletePlatform, resetPlatforms } =
    usePulma();
  const [editing, setEditing] = useState<ExternalPlatformCapability | null>(null);

  if (!platformModalOpen) return null;

  const startNew = (category: 'video' | 'image') => {
    setEditing({
      id: `custom-${Date.now()}`,
      name: '',
      category,
      vendor: 'Personalizada',
      supportedRatios: ['9:16', '16:9', '1:1'],
      maxDurationSec: category === 'video' ? 8 : undefined,
      supportsNegativePrompt: true,
      supportsKeyframeReference: true,
      supportsCameraSyntax: true,
      continuityMechanism: 'Referência de imagem inicial e descritores consistentes.',
      promptSyntaxStyle: 'Linguagem natural técnica com foco em câmara, luz e materiais.',
      notes: 'Configurada manualmente no estúdio PULMA.',
      isCustom: true,
    });
  };

  const toggleRatio = (ratio: AspectRatioOption) => {
    if (!editing) return;
    const has = editing.supportedRatios.includes(ratio);
    const next = has
      ? editing.supportedRatios.filter((r) => r !== ratio)
      : [...editing.supportedRatios, ratio];
    if (next.length === 0) return;
    setEditing({ ...editing, supportedRatios: next });
  };

  const handleSave = () => {
    if (!editing || !editing.name.trim()) return;
    savePlatform({ ...editing, name: editing.name.trim() });
    setEditing(null);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Registo de Plataformas Externas"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#303238] bg-[#151619] p-5 shadow-2xl md:rounded-3xl md:p-6 animate-fade-up">
        <div className="flex items-start justify-between gap-4 border-b border-[#303238] pb-4">
          <div>
            <p className="pulma-mono text-[10px] tracking-widest text-[#FF9B28] uppercase">
              Registo de Capacidades
            </p>
            <h2 className="mt-1 text-lg font-extrabold text-[#F6F6F4]">
              Plataformas Externas de IA
            </h2>
            <p className="mt-0.5 text-xs text-[#A4A7AD]">
              A PULMA adapta os prompts às capacidades reais configuradas para cada plataforma externa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setPlatformModalOpen(false);
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#F6F6F4] hover:border-[#FF681C]"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {editing ? (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold text-[#A4A7AD]">Nome da plataforma</span>
                <input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Ex.: Sora Turbo / Luma"
                  className="mt-1.5 w-full rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-2.5 text-sm text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#A4A7AD]">Categoria</span>
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value as 'video' | 'image' })
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-2.5 text-sm text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                >
                  <option value="video">Vídeo</option>
                  <option value="image">Imagem</option>
                </select>
              </label>
            </div>

            <div>
              <span className="text-xs font-semibold text-[#A4A7AD]">Proporções suportadas</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {ALL_RATIOS.map((r) => {
                  const active = editing.supportedRatios.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleRatio(r)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'border-[#FF681C] bg-[#FF681C]/15 text-[#F6F6F4]'
                          : 'border-[#303238] bg-[#1C1E22] text-[#A4A7AD]'
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  ['supportsNegativePrompt', 'Prompt negativo'],
                  ['supportsKeyframeReference', 'Ref. Keyframe'],
                  ['supportsCameraSyntax', 'Sintaxe de câmara'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setEditing({ ...editing, [key]: !editing[key] })}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    editing[key]
                      ? 'border-[#FF681C]/60 bg-[#FF681C]/10 text-[#F6F6F4]'
                      : 'border-[#303238] bg-[#1C1E22] text-[#A4A7AD]'
                  }`}
                >
                  <span>{label}</span>
                  {editing[key] && <Check className="h-3.5 w-3.5 text-[#FF681C]" />}
                </button>
              ))}
            </div>

            {editing.category === 'video' && (
              <label className="block">
                <span className="text-xs font-semibold text-[#A4A7AD]">Duração máxima por clip (segundos)</span>
                <input
                  type="number"
                  min={2}
                  max={30}
                  value={editing.maxDurationSec ?? 8}
                  onChange={(e) => setEditing({ ...editing, maxDurationSec: Number(e.target.value) })}
                  className="mt-1.5 w-32 rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-2 text-sm text-[#F6F6F4] outline-none focus:border-[#FF681C]"
                />
              </label>
            )}

            <label className="block">
              <span className="text-xs font-semibold text-[#A4A7AD]">Mecanismo de continuidade</span>
              <textarea
                rows={2}
                value={editing.continuityMechanism}
                onChange={(e) => setEditing({ ...editing, continuityMechanism: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-[#A4A7AD]">Notas de engenharia de prompt</span>
              <textarea
                rows={2}
                value={editing.notes}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-[#303238] bg-[#1C1E22] px-3 py-2 text-xs text-[#F6F6F4] outline-none focus:border-[#FF681C]"
              />
            </label>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleSave}
                className="flex-1 rounded-2xl bg-[#FF681C] px-4 py-3 text-sm font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
              >
                Guardar plataforma
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-2xl border border-[#303238] bg-[#24272C] px-4 py-3 text-sm font-semibold text-[#F6F6F4]"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => startNew('video')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF681C] px-3 py-2 text-xs font-bold text-[#F6F6F4] hover:bg-[#ff7835]"
              >
                <Plus className="h-3.5 w-3.5" /> Nova plataforma de vídeo
              </button>
              <button
                type="button"
                onClick={() => startNew('image')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#303238] bg-[#24272C] px-3 py-2 text-xs font-semibold text-[#F6F6F4] hover:border-[#FF681C]/60"
              >
                <Plus className="h-3.5 w-3.5" /> Nova plataforma de imagem
              </button>
              <button
                type="button"
                onClick={resetPlatforms}
                className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-[#A4A7AD] hover:text-[#F6F6F4]"
              >
                <RotateCcw className="h-3 w-3" /> Repor padrão
              </button>
            </div>

            <div className="space-y-2.5">
              {platforms.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#F6F6F4]">{p.name}</span>
                      <span className="rounded-md bg-[#24272C] px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#FF9B28] uppercase">
                        {p.category === 'video' ? 'Vídeo' : 'Imagem'}
                      </span>
                      <span className="pulma-mono text-[10px] text-[#A4A7AD]">
                        {p.supportedRatios.join(' · ')}
                        {p.maxDurationSec ? ` · máx. ${p.maxDurationSec}s` : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#A4A7AD]">{p.notes}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="rounded-xl border border-[#303238] bg-[#24272C] px-3 py-1.5 text-xs font-semibold text-[#F6F6F4] hover:border-[#FF681C]"
                    >
                      Editar
                    </button>
                    {p.isCustom && (
                      <button
                        type="button"
                        onClick={() => deletePlatform(p.id)}
                        className="rounded-xl border border-[#303238] p-1.5 text-[#A4A7AD] hover:border-red-500/50 hover:text-red-400"
                        aria-label={`Remover ${p.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
