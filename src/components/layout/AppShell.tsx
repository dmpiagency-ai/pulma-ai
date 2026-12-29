import { type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Compass,
  FolderKanban,
  Clock,
  SlidersHorizontal,
  Plus,
} from 'lucide-react';
import { ToastViewport } from '../ui/ToastViewport';
import { EASE_SETTLE, SPRING_SNAPPY } from '../ui/MotionPrimitives';
import { triggerHaptic } from '../../utils/haptics';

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

  return (
    <div className="min-h-screen w-full bg-[#0D0E10] text-[#F6F6F4]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[#303238]/80 bg-[#151619] px-4 py-5 md:flex">
        <Link
          to="/criar"
          onClick={() => triggerHaptic('light')}
          className="group flex items-center gap-3 px-2"
        >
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
              <span className="text-xs font-bold tracking-wider text-[#A4A7AD]">AI</span>
            </div>
            <p className="truncate text-[11px] text-[#A4A7AD]">A inteligência nas tuas mãos.</p>
          </div>
        </Link>

        <motion.div whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.97 }} transition={SPRING_SNAPPY} className="mt-6">
          <Link
            to="/criar"
            onClick={() => triggerHaptic('medium')}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[#FF681C] px-4 py-3 text-sm font-bold text-[#F6F6F4] transition-colors hover:bg-[#ff7835] pulma-ember-ring"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Criar</span>
          </Link>
        </motion.div>

        <nav className="mt-6 flex flex-1 flex-col gap-1.5" aria-label="Navegação principal">
          {NAV_ITEMS.filter((i) => !i.isCenter).map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => triggerHaptic('light')}
                className={`relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors tap-press ${
                  active ? 'text-[#F6F6F4]' : 'text-[#A4A7AD] hover:text-[#F6F6F4]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-xl border border-[#303238] bg-[#1C1E22]"
                  />
                )}
                <Icon className={`relative z-10 h-4 w-4 ${active ? 'text-[#FF681C]' : ''}`} />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area with Smooth Route Settle */}
      <main className="min-h-screen w-full md:pl-64">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_SETTLE }}
          className="mx-auto w-full max-w-[1200px] safe-pb-nav"
        >
          {children}
        </motion.div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-40 px-3 safe-bottom md:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-between rounded-[24px] border border-[#303238] bg-[#151619]/92 px-1.5 py-1.5 shadow-[0_-8px_32px_rgba(0,0,0,0.68)] backdrop-blur-xl">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            if (item.isCenter) {
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-label="Criar"
                  onClick={() => triggerHaptic('medium')}
                  className="relative -mt-6 flex flex-col items-center gap-1"
                >
                  <motion.span
                    whileTap={{ scale: 0.88 }}
                    animate={active ? { scale: 1.04 } : { scale: 1 }}
                    transition={SPRING_SNAPPY}
                    className={`flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0D0E10] bg-[#FF681C] text-[#F6F6F4] pulma-ember-ring ${
                      active ? 'animate-pulse-ember' : ''
                    }`}
                  >
                    <img
                      src="/brand/pulma-logo.png"
                      alt="Criar"
                      className="h-9 w-9 object-contain"
                    />
                  </motion.span>
                  <span className={`text-[10px] font-bold transition-colors ${active ? 'text-[#F6F6F4]' : 'text-[#A4A7AD]'}`}>
                    Criar
                  </span>
                </Link>
              );
            }
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => triggerHaptic('light')}
                className={`relative flex min-h-[46px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1 transition-colors tap-press ${
                  active ? 'text-[#F6F6F4]' : 'text-[#A4A7AD] active:text-[#F6F6F4]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-x-1 inset-y-0.5 rounded-2xl bg-[#24272C]/90"
                  />
                )}
                <Icon className={`relative z-10 h-5 w-5 ${active ? 'stroke-[2.3] text-[#FF681C]' : 'stroke-[1.85]'}`} />
                <span className={`relative z-10 text-[10px] ${active ? 'font-bold text-[#F6F6F4]' : 'font-medium'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <ToastViewport />
    </div>
  );
}
