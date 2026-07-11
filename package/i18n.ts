/**
 * Registers the pyams_zodb_browser extension translations in i18next.
 *
 * Called when the extension loads to inject the translation bundles into the
 * main `translation` namespace through `addResourceBundle`, so that the
 * `zodb.*` keys used by the ZODBBrowser component resolve to localized text.
 *
 * The set of languages mirrors the MyAMS core `SUPPORTED_LANGUAGES`.
 */

import i18n from 'i18next';

import en from './locales/en.json';
import fr from './locales/fr.json';
import es from './locales/es.json';
import de from './locales/de.json';
import zh from './locales/zh.json';
import hi from './locales/hi.json';
import ar from './locales/ar.json';
import pt from './locales/pt.json';

const locales: Record<string, Record<string, unknown>> = { en, fr, es, de, zh, hi, ar, pt };

export function registerTranslations(): void {
    for (const [lang, translations] of Object.entries(locales)) {
        i18n.addResourceBundle(lang, 'translation', translations, true, true);
    }
}
