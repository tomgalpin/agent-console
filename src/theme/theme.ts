export type Theme = 'light' | 'dark';

/** Also read by the inline script in index.html; keep the two in step. */
export const THEME_STORAGE_KEY = 'agent-console:theme';

export function parseStoredTheme(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/** An explicit choice wins; otherwise follow the system setting. */
export function resolveTheme(stored: Theme | null, systemPrefersDark: boolean): Theme {
  return stored ?? (systemPrefersDark ? 'dark' : 'light');
}

export function oppositeTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}
