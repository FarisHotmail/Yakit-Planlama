import { RotateCcw } from 'lucide-react';
import type { ActiveTab } from '../types/fleet';

interface TopHeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  shipmentCount: number;
  onResetKm: () => void;
}

export function TopHeader({
  activeTab,
  onSelectTab,
  shipmentCount,
  onResetKm,
}: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-11 lg:h-12 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-4 px-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => onSelectTab('calculator')}
          className="text-left text-base font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-900 cursor-pointer"
        >
          Yakıt Planlama
        </button>

        <nav
          aria-label="Ana menü"
          className="hidden lg:flex items-center gap-5 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectTab('calculator')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'calculator'
                ? 'border-zinc-900 text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Hesaplama
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('fleet')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'fleet'
                ? 'border-zinc-900 text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Filo Yönetimi
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onResetKm}
            disabled={shipmentCount === 0}
            aria-label="Girilen tüm KM değerlerini sıfırla"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>KM Sıfırla</span>
          </button>
        </div>
      </div>
    </header>
  );
}
