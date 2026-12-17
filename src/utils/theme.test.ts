import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidThemeMode,
  loadStoredTheme,
  saveStoredTheme,
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
} from './theme';

test('THEME_OPTIONS includes light, dark, and gray in Turkish', () => {
  assert.deepEqual(
    THEME_OPTIONS.map((o) => o.id),
    ['light', 'dark', 'gray']
  );
  assert.deepEqual(
    THEME_OPTIONS.map((o) => o.label),
    ['Aydınlık', 'Karanlık', 'Gri']
  );
});

test('isValidThemeMode accepts only supported theme IDs', () => {
  assert.equal(isValidThemeMode('light'), true);
  assert.equal(isValidThemeMode('dark'), true);
  assert.equal(isValidThemeMode('gray'), true);
  assert.equal(isValidThemeMode('blue'), false);
  assert.equal(isValidThemeMode(null), false);
});

test('loadStoredTheme defaults to dark and reads persisted theme safely', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
  };

  assert.equal(loadStoredTheme(mockStorage), 'dark');

  saveStoredTheme('gray', mockStorage);
  assert.equal(store.get(THEME_STORAGE_KEY), 'gray');
  assert.equal(loadStoredTheme(mockStorage), 'gray');

  saveStoredTheme('light', mockStorage);
  assert.equal(loadStoredTheme(mockStorage), 'light');

  store.set(THEME_STORAGE_KEY, 'invalid-theme');
  assert.equal(loadStoredTheme(mockStorage), 'dark');
});
