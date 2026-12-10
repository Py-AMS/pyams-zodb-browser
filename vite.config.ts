import { defineConfig, type Plugin } from 'vite';
import { federation } from '@module-federation/vite';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import pkg from './package.json' with { type: 'json' };
import { formatStats, precompressDirectory } from './components/scripts/precompress.mjs';

/**
 * Version des bundles, identique à celle du package Python (hatch-vcs / setuptools_scm) :
 * dernier tag Git si le commit courant est tagué, sinon version suivante en
 * développement (`2.6.2` + 4 commits → `2.6.3.dev4+g<hash>`).
 * La variable d'environnement `PYAMS_VERSION` est prioritaire ; à défaut de dépôt Git
 * (ou de tag), la version de `package.json` est utilisée.
 */
function getVersion(): string {
  if (process.env.PYAMS_VERSION) {
    return process.env.PYAMS_VERSION;
  }
  try {
    const described = execFileSync('git', ['describe', '--tags', '--long', '--match', '*[0-9]*'], {
      cwd: __dirname,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const match = /^v?(.+)-(\d+)-g([0-9a-f]+)$/.exec(described);
    if (match) {
      const [, tag, distance, hash] = match;
      if (distance === '0') {
        return tag;
      }
      const next = tag.replace(/(\d+)(?!.*\d)/, (n) => String(Number(n) + 1));
      return `${next}.dev${distance}+g${hash}`;
    }
  } catch {
    // pas de dépôt Git, ou aucun tag
  }
  return pkg.version;
}

const version = getVersion();

// ─── Chemin vers les shims MyAMS (copie locale ou sous-module git) ────────────
// Pour un projet externe : copier le dossier _shared depuis myams_js/packages/extensions/_shared/
// ou pointer vers celui-ci si le monorepo est disponible en local.
const sharedDir = path.resolve(__dirname, 'components/shims');

// Répertoire de sortie dans le package Python (ressources Fanstatic)
const staticDir = path.resolve(__dirname, 'src/pyams_zodb_browser/zmi/resources');

/**
 * Pré-compression (Brotli + gzip) du build de production, une fois tous les fichiers
 * écrits : un serveur frontal (nginx `brotli_static` / `gzip_static`…) peut ainsi les
 * servir directement, sans compression à la volée.
 */
function precompressPlugin(dir: string): Plugin {
  return {
    name: 'pyams-precompress',
    apply: 'build',
    closeBundle: {
      sequential: true,
      order: 'post',
      handler() {
        console.log(formatStats(path.relative(process.cwd(), dir), precompressDirectory(dir)));
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const isProd = mode === 'production';
  const suffix = isProd ? '.min' : '';
  const outDir = path.join(staticDir, isProd ? 'prod' : 'dev');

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
          './ZODBBrowser': './components/package/ZODBBrowser',
        },
        shared: {},
        // Les déclarations TypeScript (@mf-types) ne servent qu'aux développeurs
        // consommant le remote : elles ne sont générées dans aucun mode.
        dts: false,
      }),
      ...(isProd ? [precompressPlugin(outDir)] : []),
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
      // `vite build` minifie toujours par défaut, quel que soit le mode :
      // il faut donc désactiver explicitement la minification en mode développement.
      minify: isProd,
      outDir,
      emptyOutDir: true,
      // Pas de sourcemaps en production : la librairie Fanstatic expose
      // publiquement tout le dossier 'resources', ce qui rendrait le code
      // source TypeScript téléchargeable.
      sourcemap: !isProd,
      lib: {
        entry: './components/package/index.ts',
        formats: ['es'],
        fileName: `pyams-zodbbrowser-${version}${suffix}`,
      },
      rollupOptions: {
        external: [],
      },
    },
  };
});

