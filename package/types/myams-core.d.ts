/**
 * Déclarations TypeScript pour @myams/core/all
 *
 * Ce fichier expose les types des composants et systèmes MyAMS accessibles
 * depuis une extension externe via le shim myams-core-shim.mjs.
 *
 * IMPORTANT : toujours importer depuis '@myams/core/all', jamais depuis '@myams/core' directement,
 * car le chemin exact '@myams/core' ne peut pas être aliasé dans Rollup/Vite
 * (il est intercepté par rollupOptions.external avant la résolution d'alias).
 */

declare module '@myams/core/all' {
    import type { ComponentType, ReactElement, ReactNode, FC } from 'react';

    // ─── Systems ─────────────────────────────────────────────────────────────

    /** Registre de composants dynamiques. */
    export const ComponentRegistry: {
        register(key: string, component: ComponentType<unknown>): void;
        resolve(key: string): ComponentType<unknown> | undefined;
    };

    /** Bus d'événements typé. */
    export const EventBus: {
        on<T>(event: string, handler: (payload: T) => void): () => void;
        emit<T>(event: string, payload: T): void;
        off(event: string, handler: (payload: unknown) => void): void;
    };

    /** Chargement et cache des configurations UI serveur. */
    export const ConfigLoader: {
        load<T>(url: string): Promise<T>;
        invalidate(url: string): void;
    };

    /** Gestionnaire de thèmes CSS. */
    export const ThemeManager: {
        register(theme: { id: string; label: string; stylesheetUrl: string; source?: string }): void;
        apply(themeId: string): void;
        getCurrent(): string;
    };

    /** Rendu dynamique de configurations JSON. */
    export const DynamicRenderer: {
        render(config: unknown): ReactElement | null;
    };

    /** Charge les extensions distantes (Module Federation). */
    export const ExtensionLoader: {
        resolve(key: string): Promise<ComponentType<unknown>>;
    };

    /** Réponse générique renvoyée par l'ApiClient. */
    export interface ApiResponse<T> {
        data: T;
        status: number;
        headers: Record<string, string>;
    }

    /**
     * Client HTTP avec gestion centralisée des réponses API.
     *
     * Prend en charge l'authentification (en-tête `Authorization`, refresh
     * silencieux du token sur 401) et la protection CSRF. Les URLs relatives
     * sont préfixées par le `baseUrl` configuré (`/api` par défaut) ; passer une
     * URL absolue (`http(s)://…`) pour cibler un endpoint hors de ce préfixe.
     */
    export const ApiClient: {
        get<T>(url: string): Promise<ApiResponse<T>>;
        post<T>(url: string, data: Record<string, unknown>): Promise<ApiResponse<T>>;
    };

    /** Gestion de la navigation (URL, historique, menu actif). */
    export const NavigationHandler: {
        execute(action: {
            type: 'redirect' | 'content' | 'modal' | 'api' | 'emit';
            target: string;
            containerId?: string;
            method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
            openInNewTab?: boolean;
            payload?: Record<string, unknown>;
            event?: string;
        }): Promise<void>;
        getLastNavActive(): { path: string[]; target: string } | null;
    };

    /** Enregistre un composant dans le registre et déclenche son enregistrement. */
    export function registerComponent(key: string, component: ComponentType<unknown>): void;

    // ─── Common components ────────────────────────────────────────────────────

    export interface IconProps {
        name: string;
        title?: string;
        size?: number | string;
        className?: string;
        action?: {
            type: 'redirect' | 'content' | 'modal';
            target: string;
            openInNewTab?: boolean;
        };
        onClick?: () => void;
    }
    export const Icon: FC<IconProps>;
    export function renderIconToHtml(name: string): Promise<string>;

    export interface TooltipProps {
        title: string;
        placement?: 'top' | 'bottom' | 'left' | 'right';
        children: ReactElement;
    }
    export const Tooltip: FC<TooltipProps>;

    export interface AlertProps {
        variant?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger';
        dismissible?: boolean;
        children?: ReactNode;
        className?: string;
    }
    export const Alert: FC<AlertProps>;

    export interface ButtonProps {
        label?: string;
        variant?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'light' | 'dark' | 'link';
        type?: 'button' | 'submit' | 'cancel';
        disabled?: boolean;
        icon?: string;
        className?: string;
        onClick?: () => void;
    }
    export const Button: FC<ButtonProps>;
    export const ButtonGroup: FC<{ children?: ReactNode; className?: string }>;

    export interface CardProps {
        title?: string;
        icon?: string;
        collapsible?: boolean;
        className?: string;
        children?: ReactNode;
    }
    export const Card: FC<CardProps>;

    export const HTML: FC<{ content: string; className?: string }>;
    export interface FrameProps {
        src: string;
        title?: string;
        name?: string;
        height?: number | string;
        className?: string;
        allow?: string;
        allowFullScreen?: boolean;
        sandbox?: string;
        loading?: 'eager' | 'lazy';
    }
    export const Frame: FC<FrameProps>;
    export const Loading: FC<{ size?: 'sm' | 'md' | 'lg' }>;
    export const Text: FC<{ text: string; className?: string }>;

    // ─── Form components ──────────────────────────────────────────────────────

    export const DynamicForm: FC<{ configUrl: string; onSuccess?: () => void }>;
    export const FormField: FC<{ config: unknown; value: unknown; onChange: (value: unknown) => void }>;
    export const FormFieldset: FC<{ config: unknown; children?: ReactNode }>;
    export const FormTabs: FC<{ config: unknown; children?: ReactNode }>;
    export const FormContent: FC<{ items: unknown[]; values: Record<string, unknown>; onChange: (name: string, value: unknown) => void }>;
    export function validateField(config: unknown, value: unknown): string[];
    export function validateForm(config: unknown, values: Record<string, unknown>): Record<string, string[]>;

    // ─── Layout components ────────────────────────────────────────────────────

    export const ModalContainer: FC;
    export const ToastContainer: FC;
    export const ContentContainer: FC<{ targetId?: string }>;
}
