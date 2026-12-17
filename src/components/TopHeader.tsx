import { ClipboardPaste, Contrast, Moon, RotateCcw, Sun } from 'lucide-react';
import type { ActiveTab, ThemeMode } from '../types/fleet';
import { THEME_OPTIONS } from '../utils/theme';

interface TopHeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  shipmentCount: number;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onOpenTableUpdate: () => void;
  onResetKm: () => void;
}

const THEME_ICONS: Record<ThemeMode, typeof Sun> = {
  light: Sun,
  dark: Moon,
  gray: Contrast,
};

export function TopHeader({
  activeTab,
  onSelectTab,
  shipmentCount,
  theme,
  onChangeTheme,
  onOpenTableUpdate,
  onResetKm,
}: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-11 lg:h-12 border-b border-[var(--border-main)] bg-[var(--bg-header)] backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-1.5 sm:gap-3 px-2 sm:px-4">
        <button
          type="button"
          onClick={() => onSelectTab('calculator')}
          className="text-left text-[13px] sm:text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-underline)] cursor-pointer"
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
                ? 'border-[var(--accent-underline)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Hesaplama
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('fleet')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'fleet'
                ? 'border-[var(--accent-underline)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Filo Yönetimi
          </button>
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* 3-Theme Selector: Aydınlık / Karanlık / Gri */}
          <div
            role="group"
            aria-label="Tema seçimi"
            className="inline-flex items-center rounded-[2px] border border-[var(--border-main)] bg-[var(--bg-well)] p-0.5 shrink-0"
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = THEME_ICONS[option.id];
              const isSelected = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChangeTheme(option.id)}
                  aria-label={option.ariaLabel}
                  aria-pressed={isSelected}
                  title={option.ariaLabel}
                  className={`inline-flex h-[28px] items-center justify-center gap-1 rounded-[2px] px-1.5 md:px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">{option.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenTableUpdate}
            aria-label="Kayıtlı tabloyu sil ve kopyala-yapıştır ile güncelle"
            className="inline-flex min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-btn)] px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-btn-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ClipboardPaste className="hidden sm:block h-3.5 w-3.5" aria-hidden="true" />
            <span>Tabloyu Güncelle</span>
          </button>

          <button
            type="button"
            onClick={onResetKm}
            disabled={shipmentCount === 0}
            aria-label="Girilen tüm KM değerlerini sıfırla"
            className="inline-flex min-h-[34px] items-center gap-1 sm:gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-btn)] px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-btn-hover)] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="hidden sm:block h-3.5 w-3.5" aria-hidden="true" />
            <span>KM Sıfırla</span>
          </button>
        </div>
      </div>
    </header>
  );
}
