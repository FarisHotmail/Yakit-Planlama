import type { ThemeMode } from '../types/fleet';

export const THEME_STORAGE_KEY = 'yakit_planlama_theme_v1';

export const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  ariaLabel: string;
}> = [
  { id: 'light', label: 'Aydınlık', ariaLabel: 'Aydınlık tema' },
  { id: 'dark', label: 'Karanlık', ariaLabel: 'Karanlık tema' },
  { id: 'gray', label: 'Gri', ariaLabel: 'Gri tema' },
];

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'gray';
}

export function loadStoredTheme(storage?: Pick<Storage, 'getItem'>): ThemeMode {
  try {
    const target =
      storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!target) return 'dark';
    const raw = target.getItem(THEME_STORAGE_KEY);
    return isValidThemeMode(raw) ? raw : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveStoredTheme(
  theme: ThemeMode,
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const target =
      storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    target?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme === 'light' ? 'light' : 'dark';
}
