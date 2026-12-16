import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * Regra de dependência entre módulos (ver docs/ARCHITECTURE.md, seção "Módulos"):
 *   physics  → só tipos de data
 *   data     → nada do app
 *   scene    → physics, data
 *   state    → scene, physics, data
 *   workers  → physics
 *   render/ui → state, scene, physics, data (e um ao outro só via App)
 * Ninguém importa render nem ui, exceto src/App.tsx e src/main.tsx.
 */
const forbid = (...dirs) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: dirs.map((dir) => ({
        group: [`**/${dir}`, `**/${dir}/**`],
        message: `Violação da regra de dependência: este módulo não pode importar "${dir}". Veja docs/ARCHITECTURE.md.`,
      })),
    },
  ],
});

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'scripts/data/raw'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  { files: ['src/physics/**'], rules: forbid('scene', 'state', 'render', 'ui', 'workers', 'persistence') },
  { files: ['src/data/**'], rules: forbid('physics', 'scene', 'state', 'render', 'ui', 'workers') },
  { files: ['src/scene/**'], rules: forbid('state', 'render', 'ui', 'workers', 'persistence') },
  { files: ['src/state/**'], rules: forbid('render', 'ui') },
  { files: ['src/workers/**'], rules: forbid('scene', 'state', 'render', 'ui') },
  { files: ['src/render/**'], rules: forbid('ui') },
  { files: ['src/ui/**'], rules: forbid('render') },
);
