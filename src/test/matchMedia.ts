import { vi } from 'vitest';

/**
 * jsdom has no matchMedia. This fake answers `(prefers-color-scheme: dark)` and
 * lets a test flip the system setting and fire the change event.
 */
export function fakeSystemTheme(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('dark') ? dark : false;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }));
  return {
    setDark(next: boolean) {
      dark = next;
      listeners.forEach((fn) => fn());
    },
    listenerCount: () => listeners.size,
  };
}
