import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Compass, Sparkles, Wand2, Copy } from 'lucide-react';
import { usePulma } from '../context/PulmaContext';
import { EASE_SETTLE, SPRING_SNAPPY } from '../components/ui/MotionPrimitives';
import { triggerHaptic } from '../utils/haptics';

export function WelcomePage() {
  const navigate = useNavigate();
  const { markWelcomeSeen } = usePulma();

  const handleStart = () => {
    triggerHaptic('medium');
    markWelcomeSeen();
    navigate('/criar');
  };

  const handleExplore = () => {
    triggerHaptic('light');
    markWelcomeSeen();
    navigate('/explorar');
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#0D0E10] text-[#F6F6F4]">
      {/* Atmospheric Editorial Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(65% 45% at 50% 18%, rgba(255,104,28,0.28) 0%, rgba(255,155,40,0.08) 40%, rgba(13,14,16,0.98) 78%)',
          }}
        />
        <div className="absolute inset-x-0 top-14 mx-auto grid max-w-5xl grid-cols-3 gap-2 px-4 opacity-40 md:top-20 md:gap-4 md:opacity-45">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 24 }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE_SETTLE }}
            className="aspect-[3/4] overflow-hidden rounded-3xl border border-[#303238]/60"
          >
            <img src="/media/spec-stopmotion.png" alt="" className="h-full w-full object-cover" />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.04, ease: EASE_SETTLE }}
            className="aspect-[3/4] overflow-hidden rounded-3xl border border-[#FF681C]/40"
          >
            <img src="/media/spec-product.png" alt="" className="h-full w-full object-cover" />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 34 }}
            animate={{ opacity: 1, y: 32 }}
            transition={{ duration: 0.7, delay: 0.16, ease: EASE_SETTLE }}
            className="aspect-[3/4] overflow-hidden rounded-3xl border border-[#303238]/60"
          >
            <img src="/media/spec-video.png" alt="" className="h-full w-full object-cover" />
          </motion.div>
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E10] via-[#0D0E10]/78 to-[#0D0E10]/45" />
      </div>

      {/* Top Minimal Brand Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-6 md:px-10 md:pt-8">
        <div className="flex items-center gap-2.5">
          <img
            src="/brand/pulma-logo.png"
            alt="PULMA AI"
            className="h-9 w-9 object-contain"
          />
          <div className="flex items-center gap-1.5">
            <span className="text-base font-extrabold tracking-tight text-[#F6F6F4]">PULMA</span>
            <span className="text-xs font-bold tracking-wider text-[#A4A7AD]">AI</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-1 w-7 rounded-full bg-[#FF681C]" />
          <span className="h-1 w-3 rounded-full bg-[#303238]" />
          <span className="h-1 w-3 rounded-full bg-[#303238]" />
        </div>
      </header>

      {/* Center Official Emblem Showcase */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-5 py-8 text-center md:py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: EASE_SETTLE }}
          className="pulma-float-slow relative mb-6 flex h-36 w-36 items-center justify-center rounded-full border border-[#FF681C]/35 bg-[#0D0E10]/80 p-5 shadow-[0_0_80px_-10px_rgba(255,104,28,0.55)] backdrop-blur-sm md:h-44 md:w-44"
        >
          <div className="absolute inset-2 rounded-full border border-[#FF9B28]/20" />
          <img
            src="/brand/pulma-logo.png"
            alt="PULMA AI"
            className="relative h-full w-full object-contain"
          />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: EASE_SETTLE }}
          className="pulma-mono text-[11px] font-medium tracking-[0.22em] text-[#A4A7AD] uppercase"
        >
          A inteligência nas tuas mãos.
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.46, delay: 0.14, ease: EASE_SETTLE }}
          className="mt-4 max-w-2xl text-[2.15rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-[#F6F6F4] sm:text-5xl md:text-[3.5rem]"
          style={{ textWrap: 'balance' }}
        >
          A tua visão merece uma{' '}
          <span className="text-[#FF681C]">direcção excepcional.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.46, delay: 0.2, ease: EASE_SETTLE }}
          className="mt-4 max-w-xl text-sm leading-relaxed text-[#A4A7AD] sm:text-base"
        >
          Transforma qualquer ideia ou foto em criações prontas a usar em segundos.
        </motion.p>

        {/* Three compact human steps */}
        <div className="mt-7 grid w-full max-w-xl grid-cols-3 gap-2 text-left sm:gap-3">
          {[
            { icon: Sparkles, step: '01', label: 'Escreve ou cola' },
            { icon: Wand2, step: '02', label: 'A PULMA cria' },
            { icon: Copy, step: '03', label: 'Copia e usa' },
          ].map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.step}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.24 + index * 0.06, ease: EASE_SETTLE }}
                className="rounded-2xl border border-[#303238] bg-[#151619]/85 p-3 backdrop-blur-sm"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-[#F6F6F4]" />
                  <span className="pulma-mono text-[10px] text-[#A4A7AD]">{pillar.step}</span>
                </div>
                <p className="mt-2 text-xs font-bold text-[#F6F6F4]">{pillar.label}</p>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom Action Dock */}
      <footer className="relative z-10 mx-auto w-full max-w-md px-5 pb-8 safe-bottom md:max-w-lg md:pb-12">
        <div className="flex flex-col gap-3">
          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={handleStart}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF681C] px-6 py-4 text-sm font-extrabold text-[#F6F6F4] transition-colors hover:bg-[#ff7835] pulma-ember-ring md:text-base"
          >
            <span>Começar a criar</span>
            <ArrowRight className="h-4 w-4 stroke-[2.5]" />
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING_SNAPPY}
            onClick={handleExplore}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-[#303238] bg-[#151619]/90 px-6 py-3.5 text-sm font-semibold text-[#F6F6F4] transition-colors hover:border-[#FF681C]/50 hover:bg-[#1C1E22]"
          >
            <Compass className="h-4 w-4 text-[#A4A7AD]" />
            <span>Explorar estilos</span>
          </motion.button>
        </div>

        <p className="mt-4 text-center text-[11px] text-[#A4A7AD]">
          PULMA AI · Moçambique
        </p>
      </footer>
    </div>
  );
}
