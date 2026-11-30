/**
 * Tests for the pyams_zodb_browser i18n registration.
 *
 * Verifies that `registerTranslations()` injects one resource bundle per
 * supported language into i18next, and that every locale file exposes the same
 * set of `zodb.*` keys (parity), so no string is left untranslated at runtime.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

const { addResourceBundle, emit, on, state } = vi.hoisted(() => ({
    addResourceBundle: vi.fn(),
    emit: vi.fn(),
    on: vi.fn(),
    state: { language: 'fr' },
}));

vi.mock('i18next', () => ({
    default: {
        addResourceBundle,
        emit,
        on,
        get language() {
            return state.language;
        },
        get languages() {
            return [state.language, 'en'];
        },
    },
}));

import { locales as lazyLocales, registerTranslations } from '../package/i18n.ts';
import { SUPPORTED_LANGUAGES } from '../package/index.ts';

import en from '../package/locales/en.json';
import fr from '../package/locales/fr.json';
import es from '../package/locales/es.json';
import de from '../package/locales/de.json';
import zh from '../package/locales/zh.json';
import hi from '../package/locales/hi.json';
import ar from '../package/locales/ar.json';
import pt from '../package/locales/pt.json';

const locales: Record<string, Record<string, unknown>> = { en, fr, es, de, zh, hi, ar, pt };

/** Collects the flattened, dotted key paths of a nested object. */
function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
    return Object.entries(obj).flatMap(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        return value !== null && typeof value === 'object'
            ? flattenKeys(value as Record<string, unknown>, path)
            : [path];
    });
}

describe('pyams_zodb_browser i18n', () => {
    beforeEach(() => {
        addResourceBundle.mockClear();
        emit.mockClear();
    });

    it('declares a bundle or a lazy loader for every supported language', () => {
        expect(Object.keys(lazyLocales).sort()).toEqual([...SUPPORTED_LANGUAGES].sort());
        expect(typeof lazyLocales.en).toBe('object');
        for (const lang of SUPPORTED_LANGUAGES.filter((code) => code !== 'en')) {
            expect(typeof lazyLocales[lang], `locale "${lang}"`).toBe('function');
        }
    });

    it('only loads the bundles of the active languages', async () => {
        vi.resetModules();
        const { registerTranslations: register } = await import('../package/i18n.ts');
        await register();

        const registered = addResourceBundle.mock.calls.map((call) => call[0]);
        expect(registered.sort()).toEqual(['en', 'fr']);
        expect(addResourceBundle.mock.calls.find((call) => call[0] === 'fr')?.[2]).toEqual(fr);
        // Every call targets the main 'translation' namespace with deep-merge flags.
        for (const call of addResourceBundle.mock.calls) {
            expect(call[1]).toBe('translation');
            expect(call[3]).toBe(true);
            expect(call[4]).toBe(true);
        }
        // The pending load is reported to the MyAMS core.
        expect(emit).toHaveBeenCalledWith('myams:translations-pending', expect.any(Promise));
    });

    it('loads the bundle of a new language when it becomes active', async () => {
        vi.resetModules();
        on.mockClear();
        const { registerTranslations: register } = await import('../package/i18n.ts');
        await register();
        addResourceBundle.mockClear();

        const onLanguageChanged = on.mock.calls.find((call) => call[0] === 'languageChanged')?.[1];
        expect(onLanguageChanged).toBeTypeOf('function');
        state.language = 'de';
        onLanguageChanged('de');
        await register();

        expect(addResourceBundle.mock.calls.map((call) => call[0])).toEqual(['de']);
        expect(addResourceBundle.mock.calls[0][2]).toEqual(de);
        expect(on.mock.calls.filter((call) => call[0] === 'languageChanged')).toHaveLength(1);
        state.language = 'fr';
    });

    it('exposes the same keys in every locale (translation parity)', () => {
        const reference = flattenKeys(en).sort();
        expect(reference.length).toBeGreaterThan(0);
        for (const [lang, translations] of Object.entries(locales)) {
            expect(flattenKeys(translations).sort(), `locale "${lang}"`).toEqual(reference);
        }
    });

    it('keeps interpolation placeholders across all locales', () => {
        for (const [lang, translations] of Object.entries(locales)) {
            const zodb = translations.zodb as Record<string, string>;
            expect(zodb.pickleSize, `locale "${lang}" pickleSize`).toContain('{{size}}');
            expect(zodb.lastChange, `locale "${lang}" lastChange`).toContain('{{tid}}');
        }
    });
});
