import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '../theme';

/*
 * The inline script in index.html runs before React and the CSS, so a stored theme
 * is applied on the very first paint. These tests run that exact script.
 */
const indexHtml = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8');
const inline = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)?.[1] ?? '';
const run = () => new Function(inline)();

describe('no-flash theme script in index.html', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it('exists and sits in the head, before the app module', () => {
    expect(inline).not.toBe('');
    expect(indexHtml.indexOf(inline)).toBeLessThan(indexHtml.indexOf('</head>'));
    expect(indexHtml.indexOf(inline)).toBeLessThan(indexHtml.indexOf('/src/main.tsx'));
  });

  it('reads the same storage key as the app', () => {
    expect(inline).toContain(`'${THEME_STORAGE_KEY}'`);
  });

  it('applies a stored choice', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    run();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('leaves the system setting in charge when nothing valid is stored', () => {
    run();
    expect(document.documentElement.dataset.theme).toBeUndefined();
    localStorage.setItem(THEME_STORAGE_KEY, '<script>');
    run();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});
