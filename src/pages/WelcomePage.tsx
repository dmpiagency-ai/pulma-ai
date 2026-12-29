import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Layers, ScanEye, FileCode2 } from 'lucide-react';
import { usePulma } from '../context/PulmaContext';

export function WelcomePage() {
  const navigate = useNavigate();
  const { markWelcomeSeen } = usePulma();

  const handleStart = () => {
    markWelcomeSeen();
    navigate('/criar');
  };

  const handleExplore = () => {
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
        {/* Subtle studio triptych artwork representing stop-motion, commercial product & cinema */}
        <div className="absolute inset-x-0 top-14 mx-auto grid max-w-5xl grid-cols-3 gap-2 px-4 opacity-40 md:top-20 md:gap-4 md:opacity-45">
          <div className="aspect-[3/4] overflow-hidden rounded-3xl border border-[#303238]/60 translate-y-6">
            <img src="/media/spec-stopmotion.png" alt="" className="h-full w-full object-cover" />
          </div>
          <div className="aspect-[3/4] overflow-hidden rounded-3xl border border-[#FF681C]/40">
            <img src="/media/spec-product.png" alt="" className="h-full w-full object-cover" />
          </div>
          <div className="aspect-[3/4] overflow-hidden rounded-3xl border border-[#303238]/60 translate-y-8">
            <img src="/media/spec-video.png" alt="" className="h-full w-full object-cover" />
          </div>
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
            <span className="rounded-md bg-[#FF681C]/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#FF9B28]">
              AI
            </span>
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
        <div className="relative mb-6 flex h-36 w-36 items-center justify-center rounded-full border border-[#FF681C]/35 bg-[#0D0E10]/80 p-5 shadow-[0_0_80px_-10px_rgba(255,104,28,0.55)] backdrop-blur-sm md:h-44 md:w-44">
          <div className="absolute inset-2 rounded-full border border-[#FF9B28]/20" />
          <img
            src="/brand/pulma-logo.png"
            alt="Símbolo oficial PULMA AI — mão robótica a segurar chama laranja"
            className="relative h-full w-full object-contain"
          />
        </div>

        <p className="pulma-mono text-[11px] font-medium tracking-[0.22em] text-[#FF9B28] uppercase">
          A inteligência nas tuas mãos.
        </p>

        <h1 className="mt-4 max-w-2xl text-[2.15rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-[#F6F6F4] sm:text-5xl md:text-[3.5rem]">
          A tua visão merece uma{' '}
          <span className="text-[#FF681C]">direcção excepcional.</span>
        </h1>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#A4A7AD] sm:text-base">
          Transforma ideias e referências em direcção criativa e prompts profissionais.
        </p>

        {/* Three compact pillar chips */}
        <div className="mt-7 grid w-full max-w-xl grid-cols-3 gap-2 text-left sm:gap-3">
          {[
            { icon: ScanEye, step: '01', label: 'ADN Visual' },
            { icon: Layers, step: '02', label: 'Storyboard & Arte' },
            { icon: FileCode2, step: '03', label: 'Prompts Prontos' },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.step}
                className="rounded-2xl border border-[#303238] bg-[#151619]/85 p-3 backdrop-blur-sm"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-[#FF681C]" />
                  <span className="pulma-mono text-[10px] text-[#A4A7AD]">{pillar.step}</span>
                </div>
                <p className="mt-2 text-xs font-bold text-[#F6F6F4]">{pillar.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Action Dock */}
      <footer className="relative z-10 mx-auto w-full max-w-md px-5 pb-8 safe-bottom md:max-w-lg md:pb-12">
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={handleStart}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF681C] px-6 py-4 text-sm font-extrabold text-[#F6F6F4] transition hover:bg-[#ff7835] active:scale-[0.99] pulma-ember-ring md:text-base"
          >
            <span>Começar a criar</span>
            <ArrowRight className="h-4 w-4 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={handleExplore}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-[#303238] bg-[#151619]/90 px-6 py-3.5 text-sm font-semibold text-[#F6F6F4] transition hover:border-[#FF681C]/50 hover:bg-[#1C1E22]"
          >
            <Compass className="h-4 w-4 text-[#FF9B28]" />
            <span>Explorar capacidades</span>
          </button>
        </div>

        <p className="mt-4 text-center text-[11px] text-[#A4A7AD]">
          Estúdio de Inteligência Criativa · Preços transparentes em MZN (MT)
        </p>
      </footer>
    </div>
  );
}
