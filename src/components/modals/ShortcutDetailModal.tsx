import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X, ArrowRight, Copy, Check } from 'lucide-react';
import type { ShortcutDefinition } from '../../schemas/shortcutPackSchema';
import { SHORTCUT_PACK_CATEGORIES } from '../../data/shortcutPacks/presetsAndIndex';
import { usePulma } from '../../context/PulmaContext';
import { StudioImage } from '../ui/StudioImage';
import { SPRING_SHEET, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { triggerHaptic } from '../../utils/haptics';

interface Props {
  shortcut: ShortcutDefinition | null;
  onClose: () => void;
}

export function ShortcutDetailModal({ shortcut, onClose }: Props) {
  const navigate = useNavigate();
  const { notify } = usePulma();
  const [copied, setCopied] = useState(false);

  const pack = shortcut
    ? SHORTCUT_PACK_CATEGORIES.find((p) => p.id === shortcut.packId)
    : null;

  const handleCopy = async () => {
    if (!shortcut) return;
    triggerHaptic('success');
    await navigator.clipboard.writeText(shortcut.promptExample);
    setCopied(true);
    notify('Copiado', 'Pronto a usar na tua ferramenta de criação.', 'success');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleUseShortcut = () => {
    if (!shortcut) return;
    triggerHaptic('medium');
    onClose();
    const params = new URLSearchParams({
      atalhos: shortcut.command,
      intensidade: shortcut.creativeIntensity.default,
      ideia: shortcut.practicalExamplePtMz,
    });
    navigate(`/criar?${params.toString()}`);
  };

  return (
    <AnimatePresence>
      {shortcut && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[72] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={shortcut.displayNamePtMz}
        >
          <motion.div
            initial={{ y: 48, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={SPRING_SHEET}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.35 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 450) {
                onClose();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#303238] bg-[#151619] shadow-2xl md:rounded-3xl"
          >
            {/* Mobile drag handle */}
            <div className="pointer-events-none absolute top-2.5 left-1/2 z-20 h-1 w-10 -translate-x-1/2 rounded-full bg-white/40 md:hidden" />

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={SPRING_SNAPPY}
              onClick={onClose}
              className="absolute top-3.5 right-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#303238] bg-[#0D0E10]/85 text-[#F6F6F4] backdrop-blur hover:border-[#474A52]"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </motion.button>

            {/* Visual preview */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0D0E10]">
              <StudioImage
                src={shortcut.previewThumbnail}
                alt={shortcut.displayNamePtMz}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#151619] via-[#151619]/35 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5">
                {pack && (
                  <p className="text-xs font-medium text-[#A4A7AD]">{pack.titlePtMz}</p>
                )}
                <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#F6F6F4] md:text-2xl">
                  {shortcut.displayNamePtMz}
                </h2>
              </div>
            </div>

            <div className="space-y-4 p-5 safe-bottom md:p-6">
              <p className="text-sm leading-relaxed text-[#F6F6F4]/90">
                {shortcut.whatItDoesPtMz}
              </p>

              <p className="text-xs leading-relaxed text-[#A4A7AD]">
                Ideal para: {shortcut.whenToUsePtMz}
              </p>

              <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] px-4 py-3">
                <p className="text-[11px] font-semibold text-[#A4A7AD]">Exemplo de ideia</p>
                <p className="mt-1 text-xs italic leading-relaxed text-[#F6F6F4]">
                  “{shortcut.practicalExamplePtMz}”
                </p>
              </div>

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_SNAPPY}
                  onClick={handleUseShortcut}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#FF681C] px-5 py-3.5 text-sm font-bold text-[#F6F6F4] transition-colors hover:bg-[#ff7835] pulma-ember-ring"
                >
                  <span>Usar este estilo</span>
                  <ArrowRight className="h-4 w-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#303238] bg-[#1C1E22] px-5 py-3.5 text-sm font-semibold text-[#F6F6F4] transition-colors hover:border-[#474A52]"
                >
                  {copied ? <Check className="h-4 w-4 text-[#FF9B28]" /> : <Copy className="h-4 w-4 text-[#A4A7AD]" />}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
