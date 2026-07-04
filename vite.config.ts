import { defineConfig } from 'vite';
import { federation } from '@module-federation/vite';
import path from 'node:path';
import pkg from './package.json' with { type: 'json' };

// ─── Chemin vers les shims MyAMS (copie locale ou sous-module git) ────────────
// Pour un projet externe : copier le dossier _shared depuis myams_v4/packages/extensions/_shared/
// ou pointer vers celui-ci si le monorepo est disponible en local.
const sharedDir = path.resolve(__dirname, 'shims');

// Répertoire de sortie dans le package Python (ressources Fanstatic)
const staticDir = path.resolve(__dirname, 'src/pyams_zodb_browser/zmi/resources');

export default defineConfig(({ mode }) => {
  const isProd = mode === 'production';
  const suffix = isProd ? '.min' : '';

  return {
    define: {
      'process.env.NODE_ENV': JSON.stringify(mode),
      'process.env.FEDERATION_DEBUG': 'undefined',
    },
    resolve: {
      alias: [
        // ── Singletons React ───────────────────────────────────────────────────
        { find: /^react\/jsx-runtime$/, replacement: path.join(sharedDir, 'react-jsx-runtime-shim.mjs') },
        { find: /^react\/jsx-dev-runtime$/, replacement: path.join(sharedDir, 'react-jsx-runtime-shim.mjs') },
        { find: /^react-dom$/, replacement: path.join(sharedDir, 'react-dom-shim.mjs') },
        { find: /^react$/, replacement: path.join(sharedDir, 'react-shim.mjs') },
        { find: /^react-i18next$/, replacement: path.join(sharedDir, 'react-i18next-shim.mjs') },
        { find: /^i18next$/, replacement: path.join(sharedDir, 'i18next-shim.mjs') },
        // ── Core MyAMS (composants + systèmes) ────────────────────────────────
        // Important : l'alias doit être sur un sous-chemin, PAS sur '@myams/core' exact
        // car rollup.external intercepte le chemin exact avant la résolution d'alias.
        { find: /^@myams\/core\/all$/, replacement: path.join(sharedDir, 'myams-core-shim.mjs') },
      ],
    },
    plugins: [
      federation({
        name: 'pyams_zodbbrowser',
        filename: 'remoteEntry.js',
        exposes: {
          './ZODBBrowser': './package/ZODBBrowser',
        },
        shared: {},
      }),
    ],
    css: {
      preprocessorOptions: {
        scss: {
          silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'],
        },
      },
    },
    build: {
      target: 'es2020',
      outDir: path.join(staticDir, isProd ? 'prod' : 'dev'),
      emptyOutDir: true,
      sourcemap: true,
      lib: {
        entry: './package/index.ts',
        formats: ['es'],
        fileName: `pyams-zodbbrowser-${pkg.version}${suffix}`,
      },
      rollupOptions: {
        external: [],
      },
    },
  };
});

