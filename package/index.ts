/**
 * Point d'entrée de l'extension pyams_zodb_browser.
 *
 * Enregistre le composant ZODBBrowser dans le ComponentRegistry MyAMS
 * sous la clé 'pyams.zodbbrowser'.
 *
 * Le serveur le référence via `@ui_config(component='pyams.zodbbrowser')`,
 * et lui transmet sa configuration JSON (voir package/types.ts) :
 * { "component": "pyams.zodbbrowser", "props": { "view": "info", ... } }
 */
import { ComponentRegistry } from '@myams/core/all';
import { ZODBBrowser } from './ZODBBrowser.tsx';

ComponentRegistry.register('pyams.zodbbrowser', ZODBBrowser as never);

export { ZODBBrowser };
export type * from './types.ts';
