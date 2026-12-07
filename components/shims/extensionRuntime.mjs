/**
 * Shared runtime boilerplate of the MyAMS extensions (translations and components
 * registration), imported relatively by every extension and bundled into each of them.
 *
 * `i18next` is resolved, like in the extensions themselves, to the shared instance of the
 * core (`i18next-shim.mjs` alias of the extension builds).
 */

import i18n from 'i18next';

/**
 * i18next event through which the pending translation bundles are reported to the core
 * (`TRANSLATIONS_PENDING_EVENT`), so that the `ExtensionLoader` waits for them.
 */
const TRANSLATIONS_PENDING_EVENT = 'myams:translations-pending';

/** Registrations already done, keyed by the `locales` object of the extension. */
const registrations = new WeakMap();

/** Languages to provide for `language` (or the current one): itself, its base and the fallbacks. */
function getActiveLanguages(language) {
    const languages = new Set();
    for (const code of [language ?? i18n.language, ...(i18n.languages ?? [])]) {
        if (code) {
            languages.add(code);
            languages.add(code.split('-')[0]);
        }
    }
    return [...languages];
}

function createRegistration(locales) {
    const loaded = new Set();
    const pending = new Map();

    const add = (lang, translations) => {
        i18n.addResourceBundle(lang, 'translation', translations, true, true);
        loaded.add(lang);
    };

    const load = (lang) => {
        const entry = locales[lang];
        if (loaded.has(lang) || entry === undefined) {
            return Promise.resolve();
        }
        if (typeof entry !== 'function') {
            add(lang, entry);
            return Promise.resolve();
        }
        let promise = pending.get(lang);
        if (!promise) {
            promise = Promise.resolve()
                .then(entry)
                .then((module) => add(lang, module?.default ?? module))
                .catch((err) => console.warn(`[MyAMS] Unable to load the "${lang}" extension translations:`, err))
                .finally(() => pending.delete(lang));
            pending.set(lang, promise);
            i18n.emit?.(TRANSLATIONS_PENDING_EVENT, promise);
        }
        return promise;
    };

    // Static bundles are registered at once, whatever the language
    for (const [lang, entry] of Object.entries(locales)) {
        if (typeof entry !== 'function') {
            load(lang);
        }
    }
    i18n.on?.('languageChanged', (language) => {
        getActiveLanguages(language).forEach(load);
    });

    return () => Promise.all(getActiveLanguages().map(load)).then(() => undefined);
}

/**
 * Adds the translation bundles of an extension to the `translation` namespace of the shared
 * i18next instance (deep merge, overwriting).
 *
 * Each language is either a bundle (registered at once) or a loader function returning it
 * (`() => import('./locales/fr.json')`): a loader is only called when its language becomes
 * active (current language or fallback), so unused languages are never downloaded.
 * Repeated calls with the same `locales` object are idempotent. The returned promise resolves
 * once the bundles of the active languages are available (it never rejects).
 */
export function registerExtensionTranslations(locales) {
    let loadActive = registrations.get(locales);
    if (!loadActive) {
        loadActive = createRegistration(locales);
        registrations.set(locales, loadActive);
    }
    return loadActive();
}

/**
 * Registers the components of an extension in the core `ComponentRegistry`, in declaration order.
 * `components` maps each registry key to a `[component, description]` pair.
 */
export function registerExtensionComponents(registry, source, components) {
    for (const [name, [component, description]] of Object.entries(components)) {
        registry.register(name, component, source, description);
    }
}
