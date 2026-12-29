import { type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Compass,
  FolderKanban,
  Clock,
  SlidersHorizontal,
  Plus,
  Sparkles,
} from 'lucide-react';
import { usePulma } from '../../context/PulmaContext';
import { ToastViewport } from '../ui/ToastViewport';
import { PlatformRegistryModal } from '../modals/PlatformRegistryModal';

interface AppShellProps {
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/explorar', label: 'Explorar', icon: Compass, match: (p: string) => p.startsWith('/explorar') },
  {
    to: '/projectos',
    label: 'Projectos',
    icon: FolderKanban,
    match: (p: string) => p.startsWith('/projectos') || p.startsWith('/projecto/'),
  },
  {
    to: '/criar',
    label: 'Criar',
    icon: Plus,
    isCenter: true,
    match: (p: string) => p === '/' || p.startsWith('/criar'),
  },
  { to: '/historico', label: 'Histórico', icon: Clock, match: (p: string) => p.startsWith('/historico') },
  {
    to: '/definicoes',
    label: 'Definições',
    icon: SlidersHorizontal,
    match: (p: string) => p.startsWith('/definicoes') || p.startsWith('/perfil'),
  },
];

export function AppShell({ children }: AppShellProps) {
  const { pathname } = useLocation();
  const { health } = usePulma();

  return (
    <div className="min-h-screen w-full bg-[#0D0E10] text-[#F6F6F4]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[#303238]/80 bg-[#151619] px-4 py-5 md:flex">
        <Link to="/criar" className="group flex items-center gap-3 px-2">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#303238] bg-[#0D0E10]">
            <img
              src="/brand/pulma-logo.png"
              alt="PULMA AI"
              className="h-8 w-8 object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-[#F6F6F4]">PULMA</span>
              <span className="rounded-md bg-[#FF681C]/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#FF9B28]">
                AI
              </span>
            </div>
            <p className="truncate text-[11px] text-[#A4A7AD]">A inteligência nas tuas mãos.</p>
          </div>
        </Link>

        <Link
          to="/criar"
          className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-[#FF681C] px-4 py-3 text-sm font-bold text-[#F6F6F4] transition hover:bg-[#ff7835] pulma-ember-ring"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Criar
        </Link>

        <nav className="mt-6 flex flex-1 flex-col gap-1.5" aria-label="Navegação principal">
          {NAV_ITEMS.filter((i) => !i.isCenter).map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'border border-[#FF681C]/35 bg-[#FF681C]/12 text-[#F6F6F4]'
                    : 'border border-transparent text-[#A4A7AD] hover:bg-[#1C1E22] hover:text-[#F6F6F4]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#FF681C]' : ''}`} />
                <span>{item.label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#FF681C]" />}
              </Link>
            );
          })}

          <div className="my-3 h-px bg-[#303238]/70" />

          <Link
            to="/boas-vindas"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#A4A7AD] transition hover:bg-[#1C1E22] hover:text-[#F6F6F4]"
          >
            <Sparkles className="h-4 w-4" />
            <span>Apresentação</span>
          </Link>
        </nav>

        <Link
          to="/definicoes"
          className="mt-4 block rounded-2xl border border-[#303238] bg-[#1C1E22] p-3.5 transition hover:border-[#FF681C]/50"
        >
          <div className="flex items-center justify-between">
            <span className="pulma-mono text-[10px] tracking-widest text-[#A4A7AD] uppercase">
              Estado do Motor
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                health.geminiConfigured ? 'bg-emerald-400' : 'bg-[#FF9B28]'
              }`}
            />
          </div>
          <p className="mt-1.5 text-xs font-semibold text-[#F6F6F4]">
            {health.geminiConfigured
              ? 'Gemini Live: Operacional'
              : 'IA Live: Não configurada'}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-[#A4A7AD]">
            {health.geminiConfigured
              ? 'Visão multimodal e texto activos'
              : 'Compilador Especialista Local Activo'}
          </p>
        </Link>
      </aside>

      {/* Main Content Area */}
      <main className="min-h-screen w-full md:pl-64">
        <div className="mx-auto w-full max-w-[1200px] safe-pb-nav">{children}</div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-40 px-3 safe-bottom md:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-between rounded-[24px] border border-[#303238] bg-[#151619]/95 px-1.5 py-2 shadow-[0_-8px_32px_rgba(0,0,0,0.65)] backdrop-blur-lg">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            if (item.isCenter) {
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-label="Criar"
                  className="relative -mt-6 flex flex-col items-center gap-1"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0D0E10] bg-[#FF681C] text-[#F6F6F4] pulma-ember-ring transition-transform active:scale-95">
                    <img
                      src="/brand/pulma-logo.png"
                      alt="Criar"
                      className="h-9 w-9 object-contain"
                    />
                  </span>
                  <span className={`text-[10px] font-bold ${active ? 'text-[#FF9B28]' : 'text-[#F6F6F4]'}`}>
                    Criar
                  </span>
                </Link>
              );
            }
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex min-w-[54px] flex-col items-center gap-1 rounded-xl px-1.5 py-1.5 transition ${
                  active ? 'text-[#FF681C]' : 'text-[#A4A7AD] active:text-[#F6F6F4]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                <span className={`text-[10px] ${active ? 'font-bold text-[#F6F6F4]' : 'font-medium'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <ToastViewport />
      <PlatformRegistryModal />
    </div>
  );
}
