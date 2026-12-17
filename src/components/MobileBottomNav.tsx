import { ClipboardList, Calculator, Truck } from 'lucide-react';
import type { ActiveTab } from '../types/fleet';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  shipmentCount: number;
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  shipmentCount,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobil alt menü"
      className="fixed bottom-0 left-0 right-0 z-30 h-12 border-t border-[var(--border-main)] bg-[var(--bg-header)] backdrop-blur-md lg:hidden"
    >
      <div className="grid h-full grid-cols-3">
        <button
          type="button"
          onClick={() => onSelectTab('calculator')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 border-t-2 text-[11px] transition-colors ${
            activeTab === 'calculator'
              ? 'border-[var(--accent-underline)] font-semibold text-[var(--text-primary)]'
              : 'border-transparent font-medium text-[var(--text-muted)]'
          }`}
        >
          <Calculator className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Araçlar</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('outputs')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 border-t-2 text-[11px] transition-colors ${
            activeTab === 'outputs'
              ? 'border-[var(--accent-underline)] font-semibold text-[var(--text-primary)]'
              : 'border-transparent font-medium text-[var(--text-muted)]'
          }`}
        >
          <ClipboardList className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">
            Çıktılar{shipmentCount > 0 ? ` (${shipmentCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('fleet')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 border-t-2 text-[11px] transition-colors ${
            activeTab === 'fleet'
              ? 'border-[var(--accent-underline)] font-semibold text-[var(--text-primary)]'
              : 'border-transparent font-medium text-[var(--text-muted)]'
          }`}
        >
          <Truck className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Filo</span>
        </button>
      </div>
    </nav>
  );
}
