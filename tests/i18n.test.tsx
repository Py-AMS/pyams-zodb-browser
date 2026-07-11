/**
 * Tests for the pyams_zodb_browser i18n registration.
 *
 * Verifies that `registerTranslations()` injects one resource bundle per
 * supported language into i18next, and that every locale file exposes the same
 * set of `zodb.*` keys (parity), so no string is left untranslated at runtime.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

const { addResourceBundle } = vi.hoisted(() => ({ addResourceBundle: vi.fn() }));

vi.mock('i18next', () => ({
    default: { addResourceBundle },
}));

import { registerTranslations } from '../package/i18n.ts';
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
    });

    it('registers a resource bundle for every supported language', () => {
        registerTranslations();

        const registered = addResourceBundle.mock.calls.map((call) => call[0]);
        expect(registered.sort()).toEqual([...SUPPORTED_LANGUAGES].sort());
        // Every call targets the main 'translation' namespace with deep-merge flags.
        for (const call of addResourceBundle.mock.calls) {
            expect(call[1]).toBe('translation');
            expect(call[3]).toBe(true);
            expect(call[4]).toBe(true);
        }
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
