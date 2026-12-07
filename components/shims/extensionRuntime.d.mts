import type {ComponentType} from 'react';

/** Translation bundle of an extension for one language. */
export type ExtensionLocaleBundle = Record<string, unknown>;

/** Lazy loader of a translation bundle (typically `() => import('./locales/fr.json')`). */
export type ExtensionLocaleLoader = () => Promise<{default: ExtensionLocaleBundle} | ExtensionLocaleBundle>;

/** Translation bundles (or their lazy loaders) of an extension, keyed by language code. */
export type ExtensionLocales = Record<string, ExtensionLocaleBundle | ExtensionLocaleLoader>;

/** Subset of the core `ComponentRegistry` used to register the extension components. */
export interface ExtensionComponentRegistry {
    register: (
        name: string,
        component: ComponentType<Record<string, unknown>>,
        source: string,
        description?: string
    ) => void;
}

/** Components of an extension: registry key → `[component, description]`. */
export type ExtensionComponents = Record<string, readonly [component: ComponentType<never>, description: string]>;

export function registerExtensionTranslations(locales: ExtensionLocales): Promise<void>;

export function registerExtensionComponents(
    registry: ExtensionComponentRegistry,
    source: string,
    components: ExtensionComponents
): void;
