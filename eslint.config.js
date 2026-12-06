import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist', 'mock', 'fixtures', 'verify.mjs'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    // D-020: building blocks never reach into run state or features.
    files: ['src/components/**/*.{ts,tsx}'],
    ignores: ['src/components/**/tests/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/state/**', '**/state', '**/features/**'], message: 'components/ must not depend on run state or features (D-020).' }] },
      ],
    },
  },
);
