/**
 * Entry point of the pyams_zodb_browser extension.
 *
 * Registers the ZODBBrowser component in the MyAMS ComponentRegistry under the
 * 'pyams.zodbbrowser' key.
 *
 * The server references it via `@ui_config(component='pyams.zodbbrowser')`,
 * and passes it its JSON configuration (see package/types.ts):
 * { "component": "pyams.zodbbrowser", "props": { "view": "info", ... } }
 */
import { ComponentRegistry } from '@myams/core/all';
import { ZODBBrowser } from './ZODBBrowser.tsx';

ComponentRegistry.register('pyams.zodbbrowser', ZODBBrowser as never);

export { ZODBBrowser };
export type * from './types.ts';
