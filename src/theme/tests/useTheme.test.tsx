import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '../../components/ThemeToggle/ThemeToggle';
import { fakeSystemTheme } from '../../test/matchMedia';
import { THEME_STORAGE_KEY } from '../theme';

afterEach(() => vi.unstubAllGlobals());

const html = () => document.documentElement;

describe('theme toggle', () => {
  it('follows the system setting when nothing is stored, without writing a choice', () => {
    fakeSystemTheme(true);
    render(<ThemeToggle />);
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
    expect(html().dataset.theme).toBeUndefined();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('tracks a live change of the system setting', () => {
    const system = fakeSystemTheme(false);
    render(<ThemeToggle />);
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
    act(() => system.setDark(true));
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });

  it('switches to the opposite theme, applies it to <html> and remembers it', async () => {
    fakeSystemTheme(false);
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(html().dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(html().dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('keeps a stored choice even when the system setting changes', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const system = fakeSystemTheme(true);
    render(<ThemeToggle />);
    act(() => system.setDark(true));
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
  });

  it('ignores an unrecognised stored value and falls back to the system', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    fakeSystemTheme(true);
    render(<ThemeToggle />);
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });

  it('still switches for this visit when storage is blocked', async () => {
    fakeSystemTheme(false);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(html().dataset.theme).toBe('dark');
  });

  it('follows a choice made in another tab', () => {
    fakeSystemTheme(false);
    render(<ThemeToggle />);
    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'dark' }));
    });
    expect(html().dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });

  it('stops listening to the system setting when unmounted', () => {
    const system = fakeSystemTheme(false);
    const { unmount } = render(<ThemeToggle />);
    expect(system.listenerCount()).toBe(1);
    unmount();
    expect(system.listenerCount()).toBe(0);
  });
});
