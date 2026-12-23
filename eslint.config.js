import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['src/vendor/**'] },
  js.configs.recommended,
  { files: ['tools/*.browser.cjs'], languageOptions: { globals: globals.browser } },
  { files: ['src/glass.js'], languageOptions: { globals: { Moerat: 'readonly' } } },
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['tools/**/*.{js,cjs}'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  {
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { caughtErrors: 'none', argsIgnorePattern: '^_' }],
    },
  },
];
