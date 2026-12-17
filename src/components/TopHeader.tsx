import { ClipboardPaste, RotateCcw } from 'lucide-react';
import type { ActiveTab } from '../types/fleet';

interface TopHeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  shipmentCount: number;
  onOpenTableUpdate: () => void;
  onResetKm: () => void;
}

export function TopHeader({
  activeTab,
  onSelectTab,
  shipmentCount,
  onOpenTableUpdate,
  onResetKm,
}: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-11 lg:h-12 border-b border-[#2E3440] bg-[#20242B]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-2 sm:gap-4 px-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => onSelectTab('calculator')}
          className="text-left text-sm sm:text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-200 cursor-pointer"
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
                ? 'border-zinc-100 text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Hesaplama
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('fleet')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'fleet'
                ? 'border-zinc-100 text-zinc-100'
                : 'border-transparent text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Filo Yönetimi
          </button>
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenTableUpdate}
            aria-label="Kayıtlı tabloyu sil ve kopyala-yapıştır ile güncelle"
            className="inline-flex min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-[2px] border border-[#343B46] bg-[#252A32] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-zinc-200 transition-colors hover:bg-[#2F3540] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tabloyu Güncelle</span>
          </button>

          <button
            type="button"
            onClick={onResetKm}
            disabled={shipmentCount === 0}
            aria-label="Girilen tüm KM değerlerini sıfırla"
            className="inline-flex min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-[2px] border border-[#343B46] bg-[#252A32] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-zinc-200 transition-colors hover:bg-[#2F3540] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>KM Sıfırla</span>
          </button>
        </div>
      </div>
    </header>
  );
}

