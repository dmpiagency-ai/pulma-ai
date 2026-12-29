import { useState, type ReactNode } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';

interface AdvancedDetailsProps {
  title?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export function AdvancedDetails({
  title = 'Detalhes avançados',
  children,
  defaultOpen = false,
  className = '',
}: AdvancedDetailsProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`overflow-hidden rounded-2xl border border-[#303238] bg-[#151619] ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#1C1E22]"
      >
        <span className="flex items-center gap-2.5 text-xs font-bold text-[#F6F6F4] sm:text-sm">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#FF9B28]" />
          <span>{title}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#A4A7AD] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#FF681C]' : ''
          }`}
        />
      </button>
      {open && (
        <div className="border-t border-[#303238]/80 px-4 py-4 animate-fade-up">
          {children}
        </div>
      )}
    </div>
  );
}
