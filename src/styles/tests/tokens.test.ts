import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * Guards for the design system: every colour lives in tokens.css (so both themes
 * stay complete), and every var(--x) the app uses is actually defined.
 */
const SRC = resolve(__dirname, '../..');
const TOKENS = join(SRC, 'styles/tokens.css');

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesIn(path);
    return /\.(css|tsx?)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

const tokens = readFileSync(TOKENS, 'utf8');
const defined = new Set([...tokens.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

describe('design tokens', () => {
  it('gives every colour a light and a dark value', () => {
    const colourLines = tokens.split('\n').filter((line) => /^\s*--color-/.test(line));
    expect(colourLines.length).toBeGreaterThan(15);
    for (const line of colourLines) expect(line, line.trim()).toMatch(/light-dark\(/);
  });

  it('switches scheme from data-theme for both themes', () => {
    expect(tokens).toMatch(/:root\[data-theme='light'\]\s*{\s*color-scheme:\s*light;/);
    expect(tokens).toMatch(/:root\[data-theme='dark'\]\s*{\s*color-scheme:\s*dark;/);
  });

  it('uses only defined custom properties', () => {
    const missing: string[] = [];
    for (const file of filesIn(SRC)) {
      for (const [, name] of readFileSync(file, 'utf8').matchAll(/var\((--[a-z0-9-]+)/g)) {
        if (!defined.has(name)) missing.push(`${relative(SRC, file)}: ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('keeps raw colours out of component styles', () => {
    const offenders: string[] = [];
    for (const file of filesIn(SRC).filter((f) => f.endsWith('.css') && f !== TOKENS)) {
      const css = readFileSync(file, 'utf8');
      for (const [hit] of css.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g)) offenders.push(`${relative(SRC, file)}: ${hit}`);
    }
    expect(offenders).toEqual([]);
  });
});

describe('contrast (WCAG AA, 4.5:1 for text)', () => {
  const pairs = new Map(
    [...tokens.matchAll(/--(color-[a-z-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/g)].map((m) => [m[1] ?? '', [m[2] ?? '', m[3] ?? ''] as const]),
  );
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  // Every text colour on every background it is used on.
  const used: [string, string][] = [
    ['text', 'bg'], ['text', 'surface'], ['text', 'sunken'],
    ['muted', 'bg'], ['muted', 'surface'], ['muted', 'sunken'],
    ['subtle', 'surface'], ['subtle', 'sunken'],
    ['accent-text', 'accent-soft'], ['text', 'accent-soft'], ['accent-text', 'surface'], ['accent-text', 'sunken'],
    ['on-accent', 'accent'],
    ['fail-text', 'fail-soft'], ['fail-text', 'surface'],
    ['bg', 'text'],
  ];

  it.each(used)('%s on %s passes in light and dark', (fg, bg) => {
    const f = pairs.get(`color-${fg}`);
    const b = pairs.get(`color-${bg}`);
    expect(f && b).toBeTruthy();
    if (!f || !b) return;
    expect(ratio(f[0], b[0]), 'light').toBeGreaterThanOrEqual(4.5);
    expect(ratio(f[1], b[1]), 'dark').toBeGreaterThanOrEqual(4.5);
  });
});
