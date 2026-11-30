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
import { registerTranslations } from './i18n.ts';

/** Languages supported by the component (mirrors the MyAMS core language set) */
export const SUPPORTED_LANGUAGES = ['en', 'fr', 'es', 'de', 'zh', 'hi', 'ar', 'pt'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];


// Register the translation bundles as soon as the extension loads.
void registerTranslations();

ComponentRegistry.register('pyams.zodbbrowser', ZODBBrowser as never);

export { ZODBBrowser, registerTranslations };
export type * from './types.ts';
