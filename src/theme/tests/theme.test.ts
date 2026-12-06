import { describe, expect, it } from 'vitest';
import { oppositeTheme, parseStoredTheme, resolveTheme } from '../theme';

describe('theme', () => {
  it('follows the system setting when nothing is stored', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });

  it('lets a stored choice override the system setting', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('ignores stored values it does not recognise', () => {
    expect(parseStoredTheme('dark')).toBe('dark');
    expect(parseStoredTheme('sepia')).toBeNull();
    expect(parseStoredTheme(null)).toBeNull();
  });

  it('toggles to the opposite of what is showing', () => {
    expect(oppositeTheme('light')).toBe('dark');
    expect(oppositeTheme('dark')).toBe('light');
  });
});
