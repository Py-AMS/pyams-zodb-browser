/**
 * Registers the pyams_zodb_browser extension translations in i18next.
 *
 * Called when the extension loads (and by every exposed module) to inject the
 * translation bundles into the main `translation` namespace, so that the
 * `zodb.*` keys used by the ZODBBrowser component resolve to localized text.
 *
 * Only the English bundle is embedded: every other language is a lazy loader,
 * downloaded only when it becomes active (current language or fallback). The
 * pending loads are reported to the MyAMS core, whose `ExtensionLoader` waits for
 * them before rendering the extension components.
 *
 * The set of languages mirrors the MyAMS core `SUPPORTED_LANGUAGES` (see
 * `SUPPORTED_LANGUAGES` in `package/index.ts`).
 */

import { registerExtensionTranslations, type ExtensionLocales } from '../shims/extensionRuntime.mjs';

import en from './locales/en.json';

export const locales: ExtensionLocales = {
    en,
    fr: () => import('./locales/fr.json'),
    es: () => import('./locales/es.json'),
    de: () => import('./locales/de.json'),
    zh: () => import('./locales/zh.json'),
    hi: () => import('./locales/hi.json'),
    ar: () => import('./locales/ar.json'),
    pt: () => import('./locales/pt.json'),
};

/**
 * Registers the translations (idempotent); the returned promise resolves once the
 * bundles of the active languages are available.
 */
export function registerTranslations(): Promise<void> {
    return registerExtensionTranslations(locales);
}
