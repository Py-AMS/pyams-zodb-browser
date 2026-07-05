import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// ─── Configuration des tests unitaires JS (vitest) ───────────────────────────
// Distincte de `vite.config.ts` (build Module Federation) : ici on rend les
// composants React avec de vraies dépendances React/ReactDOM (jsdom) et on
// remplace les dépendances de l'hôte MyAMS (`@myams/core/all`, `react-i18next`)
// par des mocks légers — l'hôte n'est pas disponible hors runtime.
//
// La couverture est produite au format LCOV (`coverage/lcov.info`), consommé par
// SonarCloud via `sonar.javascript.lcov.reportPaths`, ainsi qu'en `text` pour le
// badge de couverture GitLab (regex du job `test`).
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@myams/core/all': path.resolve(__dirname, 'tests/mocks/myams-core.tsx'),
      'react-i18next': path.resolve(__dirname, 'tests/mocks/react-i18next.tsx'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['package/**/*.{ts,tsx}'],
      exclude: ['package/**/*.d.ts', 'package/types.ts', 'package/types/**', 'package/index.ts'],
    },
  },
});
