import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ArrowRight, Copy, Check, ShieldCheck, Layers } from 'lucide-react';
import type { ShortcutDefinition } from '../../schemas/shortcutPackSchema';
import { SHORTCUT_PACK_CATEGORIES } from '../../data/shortcutPacks/presetsAndIndex';
import { CREATIVE_INTENSITY_LABELS_PT } from '../../schemas/shortcutPackSchema';
import { usePulma } from '../../context/PulmaContext';
import { StudioImage } from '../ui/StudioImage';

interface Props {
  shortcut: ShortcutDefinition | null;
  onClose: () => void;
}

const DESTINATION_LABELS: Record<string, string> = {
  'nano-banana': 'Nano Banana',
  'gpt-image': 'GPT Image',
  'meta-ai': 'Meta AI',
  'midjourney-v7': 'Midjourney v7',
  'flux-pro': 'Flux 1.1 Pro',
  'google-flow-veo': 'Google Flow',
  seedance: 'Seedance',
  'kling-ai': 'Kling',
};

export function ShortcutDetailModal({ shortcut, onClose }: Props) {
  const navigate = useNavigate();
  const { notify } = usePulma();
  const [copied, setCopied] = useState(false);

  if (!shortcut) return null;

  const pack = SHORTCUT_PACK_CATEGORIES.find((p) => p.id === shortcut.packId);
  const destinations = Object.keys(shortcut.modelAdaptations).map(
    (id) => DESTINATION_LABELS[id] || id,
  );

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shortcut.promptExample);
    setCopied(true);
    notify('Prompt de exemplo copiado', 'Pronto para testar na tua plataforma externa.', 'success');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleUseShortcut = () => {
    onClose();
    const params = new URLSearchParams({
      categoria: 'imagem',
      atalhos: shortcut.command,
      intensidade: shortcut.creativeIntensity.default,
      ideia: shortcut.practicalExamplePtMz,
    });
    navigate(`/criar?${params.toString()}`);
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={shortcut.displayNamePtMz}
    >
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#303238] bg-[#151619] shadow-2xl md:rounded-3xl animate-fade-up">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#303238] bg-[#0D0E10]/85 text-[#F6F6F4] backdrop-blur hover:border-[#FF681C]"
          aria-label="Fechar detalhe do atalho"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Visual preview */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0E10]">
          <StudioImage
            src={shortcut.previewThumbnail}
            alt={shortcut.displayNamePtMz}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#151619] via-[#151619]/35 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5">
            <div className="flex flex-wrap items-center gap-2">
              {pack && (
                <span className="rounded-full bg-[#FF681C] px-2.5 py-0.5 text-[10px] font-bold text-[#F6F6F4]">
                  {pack.titlePtMz}
                </span>
              )}
              <span className="rounded-full border border-[#303238] bg-[#0D0E10]/85 px-2.5 py-0.5 pulma-mono text-[10px] font-bold text-[#FF9B28]">
                {shortcut.command}
                {shortcut.aliases.length > 0 ? ` (${shortcut.aliases.join(', ')})` : ''}
              </span>
              <span className="rounded-full border border-[#303238] bg-[#0D0E10]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#A4A7AD]">
                Intensidade: {CREATIVE_INTENSITY_LABELS_PT[shortcut.creativeIntensity.default]}
              </span>
            </div>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[#F6F6F4] md:text-2xl">
              {shortcut.displayNamePtMz}
            </h2>
          </div>
        </div>

        <div className="space-y-4 p-5 md:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5">
              <p className="pulma-mono text-[10px] font-bold tracking-wider text-[#FF9B28] uppercase">
                O que faz
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#F6F6F4]">
                {shortcut.whatItDoesPtMz}
              </p>
            </div>
            <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5">
              <p className="pulma-mono text-[10px] font-bold tracking-wider text-[#FF9B28] uppercase">
                Quando usar
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#F6F6F4]">
                {shortcut.whenToUsePtMz}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5">
            <p className="flex items-center gap-1.5 pulma-mono text-[10px] font-bold tracking-wider text-[#FF9B28] uppercase">
              <Layers className="h-3.5 w-3.5" /> Conceito criativo & exemplo prático
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#A4A7AD]">
              {shortcut.conceptLogic}
            </p>
            <p className="mt-2 rounded-xl border border-[#303238] bg-[#151619] px-3 py-2 text-xs italic text-[#F6F6F4]">
              Ex.: “{shortcut.practicalExamplePtMz}”
            </p>
          </div>

          {/* Prompt example */}
          <div className="overflow-hidden rounded-2xl border border-[#303238] bg-[#0D0E10]">
            <div className="flex items-center justify-between border-b border-[#303238] bg-[#1C1E22] px-3.5 py-2">
              <span className="pulma-mono text-[10px] font-bold tracking-wider text-[#FF9B28] uppercase">
                Exemplo de prompt
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg bg-[#24272C] px-2.5 py-1 text-[11px] font-semibold text-[#F6F6F4] hover:bg-[#303238]"
              >
                {copied ? <Check className="h-3 w-3 text-[#FF9B28]" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copiado' : 'Copiar prompt'}
              </button>
            </div>
            <pre className="pulma-mono whitespace-pre-wrap p-3.5 text-xs leading-relaxed text-[#F6F6F4]/90">
              {shortcut.promptExample}
            </pre>
          </div>

          {/* Preservation locks & destinations */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5">
              <p className="flex items-center gap-1.5 pulma-mono text-[10px] font-bold tracking-wider text-[#A4A7AD] uppercase">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF9B28]" /> Regras de preservação
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {shortcut.preservationLocks.map((lock) => (
                  <span
                    key={lock}
                    className="rounded-lg border border-[#303238] bg-[#151619] px-2 py-1 text-[10px] font-semibold text-[#F6F6F4]"
                  >
                    {lock}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5">
              <p className="pulma-mono text-[10px] font-bold tracking-wider text-[#A4A7AD] uppercase">
                Destinos compatíveis
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {destinations.map((dest) => (
                  <span
                    key={dest}
                    className="rounded-lg border border-[#303238] bg-[#151619] px-2 py-1 text-[10px] font-semibold text-[#FF9B28]"
                  >
                    {dest}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {shortcut.packId === 'unreal-cgi' && (
            <p className="rounded-xl border border-[#303238] bg-[#1C1E22] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#A4A7AD]">
              Nota técnica honesta: este atalho emula visualmente iluminação e acabamento CGI 3D no modelo de imagem escolhido — não executa Unreal Engine nem path tracing real.
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
            <button
              type="button"
              onClick={handleUseShortcut}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF681C] px-5 py-3.5 text-sm font-bold text-[#F6F6F4] transition hover:bg-[#ff7835] pulma-ember-ring"
            >
              <span>Usar este atalho</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-[#303238] bg-[#24272C] px-5 py-3.5 text-sm font-semibold text-[#F6F6F4] transition hover:bg-[#303238]"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
