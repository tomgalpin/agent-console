import { useCallback, useSyncExternalStore } from 'react';
import { THEME_STORAGE_KEY, oppositeTheme, parseStoredTheme, resolveTheme, type Theme } from './theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

function readStored(): Theme | null {
  try {
    return parseStoredTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null; // storage blocked (private mode, policy): fall back to the system setting
  }
}

function apply(theme: Theme | null) {
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
}

function store(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Not remembered, but still applied for this visit.
  }
  apply(theme);
  listeners.forEach((notify) => notify());
}

function subscribeStored(notify: () => void) {
  listeners.add(notify);
  // Keep other open tabs in step.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    apply(parseStoredTheme(event.newValue));
    notify();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener('storage', onStorage);
  };
}

function subscribeSystem(notify: () => void) {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

/**
 * The theme on screen, and a toggle that remembers the choice.
 * Colours themselves come from CSS (light-dark() + color-scheme); this hook only
 * decides which scheme is active, so the first paint never waits for React.
 */
export function useTheme() {
  const stored = useSyncExternalStore(subscribeStored, readStored, () => null);
  const systemDark = useSyncExternalStore(
    subscribeSystem,
    () => window.matchMedia(DARK_QUERY).matches,
    () => false,
  );
  const theme = resolveTheme(stored, systemDark);
  const toggle = useCallback(() => store(oppositeTheme(theme)), [theme]);
  return { theme, toggle };
}
