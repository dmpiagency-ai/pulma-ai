import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Mic, MicOff, Send, Sparkles, X } from 'lucide-react';
import type { PulmaProject } from '../../types/pulma';
import { usePulma } from '../../context/PulmaContext';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { SPRING_SHEET, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { triggerHaptic } from '../../utils/haptics';

const QUICK_REFINEMENTS = [
  'Quero um enquadramento mais cinematográfico.',
  'Mantém o rosto exatamente igual.',
  'Dá um toque artesanal em stop-motion.',
  'Torna isto mais apelativo para venda.',
  'Prepara para criar vídeo no Google Flow.',
];

export function ContextualAssistant({
  project,
  offsetClass = 'bottom-24 md:bottom-6',
}: {
  project: PulmaProject;
  offsetClass?: string;
}) {
  const { updateProjectPatch, notify } = usePulma();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const voice = useSpeechRecognition((transcript) => {
    setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
  });

  const handleSend = async (textOverride?: string) => {
    const instruction = (textOverride ?? input).trim();
    if (!instruction || sending) return;
    triggerHaptic('medium');
    setSending(true);
    setInput('');
    try {
      const resp = await fetch('/api/assistant/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project, instruction }),
      });
      if (!resp.ok) throw new Error('refine_failed');
      const data = (await resp.json()) as {
        reply: string;
        appliedChanges: string[];
        patch: Partial<PulmaProject>;
      };
      await updateProjectPatch(project.id, data.patch);
      triggerHaptic('success');
      notify(
        'Actualizado',
        data.appliedChanges[0] || 'Os novos detalhes foram aplicados.',
        'success',
      );
    } catch {
      notify('Indisponível', 'Não foi possível aplicar o ajuste agora.', 'warning');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Minimal Contextual Trigger Button */}
      <div className={`fixed right-4 z-30 md:right-6 ${offsetClass}`}>
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.93 }}
          transition={SPRING_SNAPPY}
          onClick={() => {
            triggerHaptic('light');
            setOpen(true);
          }}
          className="flex items-center gap-2.5 rounded-full border border-[#FF681C]/45 bg-[#1C1E22]/95 px-3.5 py-2.5 text-xs font-bold text-[#F6F6F4] shadow-2xl backdrop-blur-md transition-colors hover:border-[#FF681C] hover:bg-[#24272C] pulma-ember-ring"
          aria-label="Ajustar criação"
        >
          <img
            src="/brand/pulma-logo.png"
            alt="PULMA"
            className="h-5 w-5 object-contain"
          />
          <span className="hidden sm:inline">Ajustar</span>
          <Sparkles className="h-3.5 w-3.5 text-[#A4A7AD]" />
        </motion.button>
      </div>

      {/* Contextual Bottom Sheet / Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[72] flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-end md:justify-end md:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Ajustar criação"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={SPRING_SHEET}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.35 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90 || info.velocity.y > 450) {
                  setOpen(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#303238] bg-[#151619] shadow-2xl md:rounded-3xl"
            >
              {/* Mobile grab handle */}
              <div className="flex justify-center pt-2 md:hidden">
                <div className="h-1 w-10 rounded-full bg-[#303238]" />
              </div>

              {/* Ambient Ember Header */}
              <div
                className="flex items-center justify-between border-b border-[#303238] px-4 py-3.5"
                style={{
                  background:
                    'radial-gradient(90% 100% at 15% 0%, rgba(255,104,28,0.22) 0%, rgba(21,22,25,0.95) 75%)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#FF681C]/35 bg-[#0D0E10]">
                    <img src="/brand/pulma-logo.png" alt="PULMA" className="h-6 w-6 object-contain" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#F6F6F4]">Ajustar criação</h3>
                    <p className="max-w-[210px] truncate text-[11px] text-[#A4A7AD]">
                      {project.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#303238] bg-[#1C1E22] text-[#A4A7AD] hover:text-[#F6F6F4] tap-press"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* History */}
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {project.assistantHistory.length === 0 && (
                  <div className="rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5 text-xs leading-relaxed text-[#A4A7AD]">
                    Diz o que queres mudar e a PULMA actualiza tudo automaticamente.
                  </div>
                )}

                {project.assistantHistory.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={SPRING_SNAPPY}
                    className={`rounded-2xl border p-3 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-8 border-[#FF681C]/35 bg-[#FF681C]/12 text-[#F6F6F4]'
                        : 'mr-4 border-[#303238] bg-[#1C1E22] text-[#F6F6F4]'
                    }`}
                  >
                    <p>{msg.text}</p>
                  </motion.div>
                ))}
              </div>

              {/* Quick Contextual Suggestions */}
              <div className="border-t border-[#303238]/70 px-4 pt-3 pb-2">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {QUICK_REFINEMENTS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend(suggestion)}
                      className="shrink-0 rounded-full border border-[#303238] bg-[#1C1E22] px-3 py-1.5 text-[11px] font-medium text-[#F6F6F4] transition hover:border-[#FF681C]/70 hover:bg-[#24272C] tap-press"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice & Command Input */}
              <div className="p-3 pt-1 safe-bottom">
                {voice.errorMsg && (
                  <p className="mb-1.5 px-1 text-[11px] text-[#FF9B28]">{voice.errorMsg}</p>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex items-center gap-2 rounded-2xl border border-[#303238] bg-[#0D0E10] p-1.5 pl-3 focus-within:border-[#FF681C]/70"
                >
                  <input
                    value={voice.listening && voice.interimText ? `${input} ${voice.interimText}`.trim() : input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Diz o que queres mudar..."
                    className="min-w-0 flex-1 bg-transparent text-xs text-[#F6F6F4] placeholder-[#A4A7AD] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      voice.toggle();
                    }}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition tap-press ${
                      voice.listening
                        ? 'bg-[#FF681C] text-[#F6F6F4] animate-pulse-ember'
                        : 'bg-[#1C1E22] text-[#A4A7AD] hover:text-[#F6F6F4]'
                    }`}
                    aria-label={voice.listening ? 'Parar ditado por voz' : 'Activar ditado por voz'}
                  >
                    {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.92 }}
                    transition={SPRING_SNAPPY}
                    disabled={sending || !input.trim()}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF681C] text-[#F6F6F4] transition-colors hover:bg-[#ff7835] disabled:opacity-40"
                    aria-label="Aplicar"
                  >
                    <Send className="h-4 w-4" />
                  </motion.button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
