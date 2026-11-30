/**
 * Mock du module hôte `@myams/core/all` pour les tests unitaires.
 *
 * En production, ces symboles sont fournis par le conteneur MyAMS
 * (window.__myams_shared__). Hors runtime, on fournit des implémentations
 * minimales suffisantes pour rendre le composant ZODBBrowser sous jsdom.
 */
import React from 'react';

export const Icon = ({ name, className }: { name?: string; className?: string }): React.ReactElement => (
  <i data-icon={name} className={className} />
);

export const NavigationHandler = {
  execute: (_action: unknown): Promise<void> => Promise.resolve(),
};

export const ApiClient = {
  get: <T,>(_url: string): Promise<{ data: T }> =>
    Promise.resolve({ data: undefined as unknown as T }),
  post: <T,>(_url: string, _body?: unknown): Promise<{ data: T }> =>
    Promise.resolve({ data: undefined as unknown as T }),
};

export const ComponentRegistry = {
  register: (_name: string, _component: unknown): void => {},
};
