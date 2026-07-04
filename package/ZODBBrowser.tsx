/**
 * ZODBBrowser — Navigateur ZODB pour PyAMS (extension MyAMS v4).
 *
 * Réimplémentation React du module jQuery `zodbbrowser.js` de PyAMS v2.
 * Le composant est désormais alimenté par une configuration JSON (voir
 * `types.ts`) au lieu des templates Chameleon serveur. Il reproduit les
 * fonctionnalités historiques :
 *
 *  - navigation « go to » (résolution chemin → oid, raccourci clavier « g ») ;
 *  - sections dépliables/repliables (attributs, éléments, pickle, historique) ;
 *  - filtrage de l'historique par attribut (tout afficher / tout masquer) ;
 *  - repli automatique des listes d'éléments trop longues ;
 *  - retour arrière (rollback) avec confirmation ;
 *  - expansion à la demande des valeurs tronquées ;
 *  - liste paginée des transactions de la base (mode `history`).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, NavigationHandler, ApiClient } from '@myams/core/all';
import styles from './styles/ZODBBrowser.scss?inline';
import type {
    AttributeEntry,
    BreadcrumbItem,
    HistoryTransaction,
    ItemEntry,
    NavActionType,
    RenderedFieldValue,
    TransactionEntry,
    ValueLink,
    ValueList,
    ValueMapping,
    ZODBBrowserProps,
} from './types.ts';

// ─── Injection de la feuille de style auto-portée ────────────────────────────
const STYLE_ID = 'pyams-zodbbrowser-styles';

function injectStylesheet(): void {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
        return;
    }
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = styles;
    document.head.appendChild(style);
}

// ─── Valeurs par défaut des endpoints serveur ────────────────────────────────
const DEFAULT_PATH_TO_OID_API = 'zodbbrowser_path_to_oid';
const DEFAULT_TRUNCATED_API = 'zodbbrowser_truncated';
const GOTO_SHORTCUT_KEY = 'g';
const ITEMS_AUTOCOLLAPSE_THRESHOLD = 30;

// ─── En-tête commun avec champ « go to » ─────────────────────────────────────

interface GoToHeadingProps {
    breadcrumbs?: BreadcrumbItem[];
    title?: string;
    path?: string;
    pickleSize?: number;
    objectType?: string;
    pathToOidApi: string;
    linkAction: NavActionType;
}

interface GoToError {
    message: string;
    partialUrl?: string;
    partialPath?: string;
}

function GoToHeading(props: GoToHeadingProps): React.ReactElement {
    const { breadcrumbs, title, path, pickleSize, objectType, pathToOidApi, linkAction } = props;
    const { t } = useTranslation();
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState(path ?? '');
    const [status, setStatus] = useState<string | null>(null);
    const [error, setError] = useState<GoToError | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setValue(path ?? '');
    }, [path]);

    const show = useCallback(() => setEditing(true), []);
    const hide = useCallback(() => {
        setEditing(false);
        window.setTimeout(() => setError(null), 50);
    }, []);

    useEffect(() => {
        if (editing) {
            inputRef.current?.focus();
        }
    }, [editing]);

    // Raccourci clavier global « g » pour ouvrir le champ de saisie.
    useEffect(() => {
        const onKeyPress = (event: KeyboardEvent): void => {
            const tag = (event.target as HTMLElement | null)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA') {
                return;
            }
            if (event.key === GOTO_SHORTCUT_KEY && !editing) {
                event.preventDefault();
                show();
            }
        };
        document.addEventListener('keypress', onKeyPress);
        return () => document.removeEventListener('keypress', onKeyPress);
    }, [editing, show]);

    const activate = useCallback(async () => {
        setStatus(t('zodb.goto.loading', { defaultValue: 'Loading…' }));
        setError(null);
        try {
            const url = resolveApiUrl(`${pathToOidApi}?path=${encodeURIComponent(value)}`);
            const { data } = await ApiClient.get<{
                url?: string;
                error?: string;
                partial_url?: string;
                partial_path?: string;
            }>(url);
            setStatus(null);
            if (data.url) {
                navigateTo(data.url, linkAction);
            } else if (data.error) {
                setError({
                    message: data.error,
                    partialUrl: data.partial_url,
                    partialPath: data.partial_path,
                });
            } else {
                setError({ message: t('zodb.goto.unknown', { defaultValue: 'Not found' }) });
            }
        } catch {
            setStatus(null);
            setError({
                message: t('zodb.goto.serverError', {
                    defaultValue: 'Unknown error (maybe server is offline?)',
                }),
            });
        }
    }, [pathToOidApi, value, linkAction, t]);

    const onKeyDown = useCallback(
        (event: React.KeyboardEvent) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                void activate();
            } else if (event.key === 'Escape') {
                hide();
            }
        },
        [activate, hide],
    );

    return (
        <div className="heading">
            {editing ? (
                <h1 id="goto">
                    <input
                        ref={inputRef}
                        type="text"
                        className="goto"
                        id="gotoInput"
                        name="goto"
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        onBlur={hide}
                        onKeyDown={onKeyDown}
                    />
                </h1>
            ) : (
                <h1 id="path"
                    onClick={show}
                    role="button">
                    {breadcrumbs && breadcrumbs.length > 0 ? (
                        <span className="breadcrumbs">
                            {breadcrumbs.map((crumb, index) => (
                                <React.Fragment key={index}>
                                    {index > 0 && ' / '}
                                    {crumb.target ? (
                                        <NavLink href={crumb.target}
                                                 action={linkAction}>
                                            {crumb.label}
                                        </NavLink>
                                    ) : (
                                        <span>{crumb.label}</span>
                                    )}
                                </React.Fragment>
                            ))}
                        </span>
                    ) : (
                        title ?? path
                    )}
                </h1>
            )}

            {(status || error) && (
                <span id="pathError"
                      className={error ? 'error' : undefined}>
                    {status}
                    {error?.message}
                    {error?.partialUrl && error.partialPath && (
                        <>
                            {', '}
                            {t('zodb.goto.wouldYouLike', { defaultValue: 'would you like to' })}{' '}
                            <NavLink href={error.partialUrl}
                                     action={linkAction}>
                                {t('zodb.goto.goTo', { defaultValue: 'go to' })} {error.partialPath}
                            </NavLink>{' '}
                            {t('zodb.goto.instead', { defaultValue: 'instead?' })}
                        </>
                    )}
                </span>
            )}

            {typeof pickleSize === 'number' && (
                <span className="pickleSize">
                    {' '}
                    {t('zodb.pickleSize', {
                        count: pickleSize,
                        defaultValue: `${pickleSize} bytes pickled`,
                    })}
                </span>
            )}
            {objectType && <h2 className="type">{objectType}</h2>}
        </div>
    );
}

// ─── Navigation interne ──────────────────────────────────────────────────────

function navigateTo(target: string, type: NavActionType): void {
    NavigationHandler.execute({ type, target });
}

/**
 * Construit une URL absolue à partir d'un endpoint relatif à la page courante.
 *
 * Les endpoints ZODB (`zodbbrowser_path_to_oid`, `zodbbrowser_truncated`) sont
 * résolus relativement à `window.location`, comme le faisait `fetch`. On produit
 * une URL absolue afin que l'ApiClient la cible directement, sans lui appliquer
 * son préfixe `baseUrl` (réservé aux endpoints relatifs de l'API MyAMS).
 */
function resolveApiUrl(endpoint: string): string {
    return new URL(endpoint, window.location.href).href;
}

interface NavLinkProps {
    href: string;
    action?: NavActionType;
    className?: string;
    title?: string;
    children: React.ReactNode;
}

/** Lien interne déclenchant la navigation MyAMS (au lieu d'un rechargement). */
function NavLink({ href, action, className, title, children }: NavLinkProps): React.ReactElement {
    const onClick = useCallback(
        (event: React.MouseEvent) => {
            if (action) {
                event.preventDefault();
                navigateTo(href, action);
            }
        },
        [href, action],
    );
    return (
        <a href={href}
           className={className}
           title={title}
           onClick={onClick}>
            {children}
        </a>
    );
}

// ─── Valeur HTML rendue côté serveur (avec expansion des « truncated ») ──────

interface RenderedValueProps {
    html: string;
    truncatedApi: string;
    className?: string;
    tag?: 'span' | 'div';
}

/**
 * Injecte un fragment HTML pré-rendu et gère le clic sur les marqueurs
 * `span.truncated` : récupère la valeur complète via l'endpoint serveur et
 * remplace le marqueur (comportement de `zodbbrowser_truncated` en v2).
 */
function RenderedValue({ html, truncatedApi, className, tag = 'span' }: RenderedValueProps): React.ReactElement {
    const ref = useRef<HTMLElement>(null);

    useEffect(() => {
        const root = ref.current;
        if (!root) {
            return;
        }
        const placeholders = root.querySelectorAll<HTMLElement>('span.truncated');
        const cleanups: Array<() => void> = [];
        placeholders.forEach((placeholder) => {
            const handler = async (event: Event): Promise<void> => {
                event.preventDefault();
                const id = placeholder.getAttribute('id');
                if (!id) {
                    return;
                }
                try {
                    const url = resolveApiUrl(`${truncatedApi}?id=${encodeURIComponent(id)}`);
                    const { data } = await ApiClient.get<string>(url);
                    placeholder.outerHTML = data;
                } catch {
                    /* on laisse le marqueur en place en cas d'échec */
                }
            };
            placeholder.addEventListener('click', handler);
            cleanups.push(() => placeholder.removeEventListener('click', handler));
        });
        return () => cleanups.forEach((cleanup) => cleanup());
    }, [html, truncatedApi]);

    const Tag = tag;
    return (
        <Tag
            ref={ref as never}
            className={className}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}

// ─── Valeur d'attribut/élément (HTML riche ou lien structuré) ────────────────

interface FieldValueProps {
    value: RenderedFieldValue | RenderedFieldValue[];
    truncatedApi: string;
    linkAction: NavActionType;
    /** Si vrai, les liens internes sont rendus comme texte (pas de `<a>`).
     *  Utilisé lorsqu'un conteneur parent porte déjà un lien global. */
    disableLinks?: boolean;
}

/**
 * Rend la valeur d'un attribut ou d'un élément (récursivement) :
 *  - tableau : valeurs séparées par « , » (les liens de label vide ou « None »
 *    sont ignorés) ;
 *  - chaîne : fragment HTML pré-rendu (via {@link RenderedValue}) ;
 *  - `ValueList` `{ items, action }` : liste « Libellé : valeur » avec lien global ;
 *  - `ValueLink` : lien structuré déclenchant la navigation MyAMS ;
 *  - `ValueMapping` : objet `{ clé: valeur }` rendu « clé : valeur » ligne par
 *    ligne, la valeur pouvant être elle-même un mapping (imbrication).
 */
function FieldValue({ value, truncatedApi, linkAction, disableLinks }: FieldValueProps): React.ReactElement {
    if (Array.isArray(value)) {
        const items = value.filter((item) => !isEmptyLink(item));
        return (
            <>
                {items.map((item, index) => (
                    <div key={index}>
                        {index > 0 && <>,{" "}</>}
                        <FieldValue value={item}
                                    truncatedApi={truncatedApi}
                                    linkAction={linkAction}
                                    disableLinks={disableLinks} />
                    </div>
                ))}
            </>
        );
    }
    if (typeof value === 'string') {
        return <RenderedValue html={value}
                              truncatedApi={truncatedApi} />;
    }
    // Structure « liste avec action globale » `{ items, action }` : chaque
    // entrée d'`items` est rendue « Libellé : valeur » (séparées par des sauts
    // de ligne) et l'ensemble de la liste porte le lien `action` s'il existe.
    if (isValueList(value)) {
        return <ValueListView list={value}
                              truncatedApi={truncatedApi}
                              linkAction={linkAction}
                              disableLinks={disableLinks} />;
    }
    if (isValueLink(value)) {
        return <ValueLinkView link={value}
                              linkAction={linkAction}
                              disableLinks={disableLinks} />;
    }
    // Objet « mapping » `{ clé: valeur }` (éventuellement imbriqué).
    return <MappingView value={value}
                        truncatedApi={truncatedApi}
                        linkAction={linkAction}
                        disableLinks={disableLinks} />;
}

/** Vrai si la valeur est un {@link ValueLink} dont le label est vide ou « None ». */
function isEmptyLink(value: RenderedFieldValue): boolean {
    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value)
        && typeof (value as ValueLink).label === 'string'
        && ((value as ValueLink).label === '' || (value as ValueLink).label === 'None');
}

/** Vrai si la valeur (ou toutes les entrées d'un tableau) est un lien « vide ». */
function valueIsEmpty(value: RenderedFieldValue | RenderedFieldValue[]): boolean {
    if (Array.isArray(value)) {
        return value.every((item) => isEmptyLink(item));
    }
    return isEmptyLink(value);
}

/**
 * Distingue un {@link ValueLink} (objet possédant une propriété `label` de
 * type chaîne) d'un objet « mapping » `{ clé: ValueLink }`.
 */
function isValueLink(value: ValueLink | ValueMapping): value is ValueLink {
    return typeof (value as ValueLink).label === 'string';
}

/**
 * Reconnaît la structure {@link ValueList} `{ items, action }` (présence d'une
 * propriété `items`, qu'il s'agisse d'un objet mapping unique ou d'un tableau).
 */
function isValueList(value: ValueLink | ValueList | ValueMapping): value is ValueList {
    return typeof value === 'object' && value !== null && 'items' in value;
}

// ─── Mapping récursif « clé : valeur » ───────────────────────────────────────

interface MappingViewProps {
    value: ValueMapping;
    truncatedApi: string;
    linkAction: NavActionType;
    disableLinks?: boolean;
}

/**
 * Rend un {@link ValueMapping} : chaque entrée est affichée « clé : valeur »,
 * les lignes étant séparées par des sauts de ligne. Une clé vide (`""`) ou
 * « None » n'affiche pas de préfixe ; les entrées dont la valeur est vide
 * (liens de label vide ou « None ») sont ignorées. La valeur est rendue
 * récursivement, ce qui prend en charge les mappings imbriqués.
 */
function MappingView({ value, truncatedApi, linkAction, disableLinks }: MappingViewProps): React.ReactElement {
    const entries = Object.entries(value).filter(([, val]) => !valueIsEmpty(val));
    return (
        <div className="d-inline-block">
            {'{'}
            {entries.map(([key, val], index) => {
                const showKey = key !== '' && key !== 'None';
                return (
                    <div className="d-flex flex-row align-items-start ps-3"
                         key={index}>
                        {index > 0 && <br />}
                        {showKey && (
                            <span className="me-1"
                                  dangerouslySetInnerHTML={{ __html: `${key}:` }} />
                        )}
                        <FieldValue value={val}
                                    truncatedApi={truncatedApi}
                                    linkAction={linkAction}
                                    disableLinks={disableLinks} />
                    </div>
                );
            })}
            {'}'}
        </div>
    );
}

// ─── Liste « Libellé : valeur » avec action globale ──────────────────────────

interface ValueListViewProps {
    list: ValueList;
    truncatedApi: string;
    linkAction: NavActionType;
    disableLinks?: boolean;
}

/**
 * Rend une {@link ValueList} : chaque entrée de `items` (mapping éventuellement
 * imbriqué) est rendue récursivement « Libellé : valeur » via {@link FieldValue},
 * les entrées étant séparées par des sauts de ligne. L'ensemble de la liste est
 * enveloppé dans le lien `action` s'il est présent ; dans ce cas les liens
 * internes sont désactivés (pas de `<a>` imbriqués).
 */
function ValueListView({ list, truncatedApi, linkAction, disableLinks }: ValueListViewProps): React.ReactElement {
    const items = Array.isArray(list.items) ? list.items : [list.items];
    const hasAction = !disableLinks && !!list.action;
    const isEmpty = items.length === 0
        || items.every((item) =>
            typeof item === 'object' && item !== null && Object.keys(item).length === 0);
    const content = isEmpty ? (
        '[]'
    ) : (
        <>
            {items.map((item, index) => (
                <React.Fragment key={index}>
                    {index > 0 && <br />}
                    <FieldValue value={item}
                                truncatedApi={truncatedApi}
                                linkAction={linkAction}
                                disableLinks={hasAction || disableLinks} />
                </React.Fragment>
            ))}
        </>
    );
    if (!hasAction) {
        return <div className="d-inline-block">{content}</div>;
    }
    return (
        <NavLink href={list.action!.target}
                 action={list.action!.type ?? linkAction}
                 className={list.action!.className}
                 title={list.action!.title}>
            {content}
        </NavLink>
    );
}

// ─── Lien structuré (texte + action de navigation) ───────────────────────────

interface ValueLinkViewProps {
    link: ValueLink;
    linkAction: NavActionType;
    disableLinks?: boolean;
}

function ValueLinkView({ link, linkAction, disableLinks }: ValueLinkViewProps): React.ReactElement {
    if (!link.action || disableLinks) {
        return <span dangerouslySetInnerHTML={{ __html: link.label }} />;
    }
    return (
        <NavLink
            href={link.action.target}
            action={link.action.type ?? linkAction}
            className={link.action.className}
            title={link.action.title}
        >
            <span dangerouslySetInnerHTML={{ __html: link.label }} />
        </NavLink>
    );
}

interface CollapsibleProps {
    title: React.ReactNode;
    level?: 'h3' | 'h5';
    defaultCollapsed?: boolean;
    children: React.ReactNode;
}

function Collapsible({ title, level = 'h3', defaultCollapsed = false, children }: CollapsibleProps): React.ReactElement {
    const [collapsed, setCollapsed] = useState(defaultCollapsed);
    const toggle = useCallback(() => setCollapsed((value) => !value), []);
    const Heading = level;
    return (
        <>
            <Heading className="expander"
                     onClick={toggle}
                     role="button">
                <Icon name={collapsed ? 'fa6/FaChevronRight' : 'fa6/FaChevronDown'}
                      size="0.8em" />
                &nbsp;{title}
            </Heading>
            <div className="collapsible"
                 style={collapsed ? { display: 'none' } : undefined}>
                {children}
            </div>
        </>
    );
}

// ─── Section « Attributes » avec filtrage ────────────────────────────────────

interface AttributesSectionProps {
    attributes: AttributeEntry[] | null | undefined;
    error?: string;
    truncatedApi: string;
    linkAction: NavActionType;
    checked: Set<string>;
    onToggle: (name: string) => void;
    onShowAll: () => void;
    onHideAll: () => void;
}

function AttributesSection(props: AttributesSectionProps): React.ReactElement | null {
    const { attributes, error, truncatedApi, linkAction, checked, onToggle, onShowAll, onHideAll } = props;
    const { t } = useTranslation();
    if (attributes == null && !error) {
        return null;
    }
    return (
        <div className="attributes">
            <Collapsible title={t('zodb.attributes', { defaultValue: 'Attributes' })}>
                {error && (
                    <div className="error">
                        {t('zodb.loadError', { defaultValue: 'Could not load the object:' })} {error}
                    </div>
                )}
                {!error && (!attributes || attributes.length === 0) && (
                    <span className="empty">{t('zodb.none', { defaultValue: 'There are none.' })}</span>
                )}
                {attributes && attributes.length > 0 && (
                    <>
                        {attributes.map((attr) => (
                            <div className="d-flex flex-row align-items-start"
                                 key={attr.name}>
                                <input
                                    type="checkbox"
                                    className="filter"
                                    name={attr.name}
                                    checked={checked.has(attr.name)}
                                    onChange={() => onToggle(attr.name)}
                                />
                                <strong className="me-1">{attr.name}:</strong>
                                <FieldValue value={attr.value}
                                            truncatedApi={truncatedApi}
                                            linkAction={linkAction} />
                            </div>
                        ))}
                        <div className="buttons">
                            <button type="button"
                                    className="jsbutton"
                                    onClick={onShowAll}>
                                {t('zodb.showAll', { defaultValue: 'show all' })}
                            </button>
                            <button type="button"
                                    className="jsbutton"
                                    onClick={onHideAll}>
                                {t('zodb.hideAll', { defaultValue: 'hide all' })}
                            </button>
                        </div>
                    </>
                )}
            </Collapsible>
        </div>
    );
}

// ─── Section « Items » ───────────────────────────────────────────────────────

function ItemsSection({
    items,
    truncatedApi,
    linkAction,
}: {
    items: ItemEntry[] | null | undefined;
    truncatedApi: string;
    linkAction: NavActionType;
}): React.ReactElement | null {
    const { t } = useTranslation();
    if (items == null) {
        return null;
    }
    const tooMany = items.length > ITEMS_AUTOCOLLAPSE_THRESHOLD;
    return (
        <div className="items">
            <Collapsible
                title={`${t('zodb.items', { defaultValue: 'Items' })} (${items.length})`}
                defaultCollapsed={tooMany}
            >
                {items.length === 0 ? (
                    <span className="empty">{t('zodb.none', { defaultValue: 'There are none.' })}</span>
                ) : (
                    items.map((item, index) => (
                        <div className="d-flex flex-row align-items-start"
                             key={index}>
                            <strong className="me-1">
                                {typeof item.name === 'string' ? (
                                    item.name
                                ) : (
                                    <FieldValue value={item.name}
                                                truncatedApi={truncatedApi}
                                                linkAction={linkAction} />
                                )}:
                            </strong>
                            <FieldValue value={item.value}
                                        truncatedApi={truncatedApi}
                                        linkAction={linkAction} />
                        </div>
                    ))
                )}
            </Collapsible>
        </div>
    );
}

// ─── Transaction (mode `info`) avec diff filtré et rollback ─────────────────

interface InfoTransactionProps {
    transaction: TransactionEntry;
    isFirstRow: boolean;
    hasRequestedTid: boolean;
    checkedAttributes: Set<string>;
    filterActive: boolean;
    truncatedApi: string;
    linkAction: NavActionType;
    readonly?: boolean;
}

function InfoTransaction(props: InfoTransactionProps): React.ReactElement {
    const { transaction, isFirstRow, hasRequestedTid, checkedAttributes, filterActive, truncatedApi, linkAction, readonly } =
        props;
    const { t } = useTranslation();
    const [confirming, setConfirming] = useState(false);

    const formRef = useRef<HTMLFormElement>(null);

    const visibleDiff = useMemo(() => {
        if (!transaction.diff) {
            return { items: [], hidden: 0 };
        }
        if (!filterActive) {
            return { items: transaction.diff, hidden: 0 };
        }
        const items = transaction.diff.filter((item) => checkedAttributes.has(item.name));
        return { items, hidden: transaction.diff.length - items.length };
    }, [transaction.diff, filterActive, checkedAttributes]);

    const doRollback = useCallback(() => {
        formRef.current?.requestSubmit();
    }, []);

    const isCurrent = transaction.current || (isFirstRow && !hasRequestedTid);
    const className = `transaction${isCurrent ? ' current' : ''}${confirming ? ' focus' : ''}`;

    return (
        <div className={className} id={`tid${transaction.utid}`}>
            <h4 className="transaction">
                {transaction.recordHref && (
                    <NavLink href={transaction.recordHref}
                             action={linkAction}
                             className="subtitle">
                        {t('zodb.viewRecord', { defaultValue: 'view transaction record' })}
                    </NavLink>
                )}
                <NavLink href={transaction.href}
                         action={linkAction}
                         className="title">
                    #{transaction.index}: {' '}
                    <span className="timestamp"
                          title="UTC">
                        {transaction.timestamp}
                    </span>{' '}
                    {transaction.user && (
                        <span className="user"
                              title={`user from site ${transaction.userLocation ?? ''}`}>
                            {transaction.user}
                        </span>
                    )}{' '}
                    {transaction.location && (
                        <span className="location"
                              title={transaction.requestType}>
                            {transaction.location}
                        </span>
                    )}{' '}
                    <span className="description">{transaction.description}</span>
                </NavLink>
            </h4>

            {!isFirstRow && !readonly && transaction.rollback && (
                <div className="toolbox">
                    <form
                        ref={formRef}
                        action={transaction.rollback.action}
                        className="rollback"
                        method="post"
                    >
                        <input type="hidden"
                               name="oid"
                               value={transaction.rollback.oid} />
                        <input type="hidden"
                               name="tid"
                               value={transaction.rollback.tid ?? ''} />
                        <input type="hidden"
                               name="rtid"
                               value={transaction.rollback.rtid} />
                        <input type="hidden"
                               name="confirmed"
                               value="1" />
                        <input type="hidden"
                               name="ROLLBACK"
                               value="" />
                    </form>
                    {!confirming && (
                        <button type="button"
                                className="rollbackbtn"
                                onClick={() => setConfirming(true)}>
                            {t('zodb.revert', { defaultValue: 'Revert to this state' })}
                        </button>
                    )}
                </div>
            )}

            {transaction.error && (
                <div className="error">
                    {t('zodb.historyLoadError', { defaultValue: 'Could not load historical state:' })}{' '}
                    {transaction.error}
                </div>
            )}

            {transaction.diff && transaction.diff.length > 0 && (
                <div className="diff">
                    {visibleDiff.items.map((item, index) => (
                        <RenderedValue
                            key={index}
                            tag="div"
                            className="diffitem"
                            html={item.html}
                            truncatedApi={truncatedApi}
                        />
                    ))}
                    {visibleDiff.hidden > 0 && (
                        <div className="filtered">
                            {visibleDiff.hidden === 1
                                ? t('zodb.itemHidden', { defaultValue: '1 item hidden' })
                                : t('zodb.itemsHidden', {
                                      count: visibleDiff.hidden,
                                      defaultValue: `${visibleDiff.hidden} items hidden`,
                                  })}
                        </div>
                    )}
                </div>
            )}

            {confirming && (
                <div id="confirmation">
                    <div className="message">
                        {t('zodb.rollbackWarning', {
                            defaultValue:
                                'This is a dangerous operation that may break data integrity. Are you really sure you want to do this?',
                        })}
                    </div>
                    <button type="button"
                            onClick={doRollback}>
                        {t('zodb.reallyRevert', { defaultValue: 'Really revert to this state' })}
                    </button>
                    <button type="button"
                            onClick={() => setConfirming(false)}>
                        {t('zodb.cancel', { defaultValue: 'Cancel' })}
                    </button>
                </div>
            )}
        </div>
    );
}

// ─── Vue « info » (navigateur d'objet) ───────────────────────────────────────

function InfoView(props: ZODBBrowserProps): React.ReactElement {
    const { t } = useTranslation();
    const linkAction = props.linkAction ?? 'redirect';
    const truncatedApi = props.truncatedApi ?? DEFAULT_TRUNCATED_API;
    const pathToOidApi = props.pathToOidApi ?? DEFAULT_PATH_TO_OID_API;

    // État de filtrage : ensemble des attributs cochés.
    const allNames = useMemo(() => (props.attributes ?? []).map((attr) => attr.name), [props.attributes]);
    const [checked, setChecked] = useState<Set<string>>(() => new Set(allNames));

    useEffect(() => {
        setChecked(new Set(allNames));
    }, [allNames]);

    // Le filtre est actif dès qu'au moins un attribut est décoché.
    const filterActive = checked.size < allNames.length;

    const onToggle = useCallback((name: string) => {
        setChecked((prev) => {
            const next = new Set(prev);
            if (next.has(name)) {
                next.delete(name);
            } else {
                next.add(name);
            }
            return next;
        });
    }, []);
    const onShowAll = useCallback(() => setChecked(new Set(allNames)), [allNames]);
    const onHideAll = useCallback(() => setChecked(new Set()), []);

    return (
        <div className="zodbbrowser">
            <GoToHeading
                breadcrumbs={props.breadcrumbs}
                path={props.path}
                pickleSize={props.pickleSize}
                objectType={props.objectType}
                pathToOidApi={pathToOidApi}
                linkAction={linkAction}
            />

            {props.latest === false && props.stateTid && (
                <div className="tid-info">
                    {t('zodb.at', { defaultValue: 'at' })}{' '}
                    <NavLink href={`#zodbbrowser_history?tid=${props.stateTid}`}
                             action={linkAction}>
                        {props.stateTidNice}
                    </NavLink>{' '}
                    {t('zodb.lastChange', {
                        defaultValue: `(last change before or at ${props.requestedTidNice ?? ''})`,
                    })}
                </div>
            )}

            <AttributesSection
                attributes={props.attributes}
                error={props.attributesError}
                truncatedApi={truncatedApi}
                linkAction={linkAction}
                checked={checked}
                onToggle={onToggle}
                onShowAll={onShowAll}
                onHideAll={onHideAll}
            />

            <ItemsSection items={props.items}
                          truncatedApi={truncatedApi}
                          linkAction={linkAction} />

            {props.pickleData != null && (
                <div className="pickle">
                    <Collapsible
                        title={t('zodb.rawPickle', { defaultValue: 'Raw pickle data' })}
                        defaultCollapsed
                    >
                        <pre>{props.pickleData}</pre>
                    </Collapsible>
                </div>
            )}

            {props.transactions && props.transactions.length > 0 && (
                <div className="history">
                    <Collapsible title={t('zodb.history', { defaultValue: 'History' })}>
                        <div className={props.requestedTid ? 'none' : 'latest'}>
                            <h4 className="transaction">
                                <NavLink
                                    href={`#zodbbrowser?oid=${props.objectIdHex ?? ''}`}
                                    action={linkAction}
                                    className="title"
                                >
                                    {t('zodb.latest', { defaultValue: 'Latest' })}
                                </NavLink>
                            </h4>
                        </div>
                        {props.transactions.map((transaction, index) => (
                            <InfoTransaction
                                key={transaction.utid}
                                transaction={transaction}
                                isFirstRow={index === 0}
                                hasRequestedTid={Boolean(props.requestedTid)}
                                checkedAttributes={checked}
                                filterActive={filterActive}
                                truncatedApi={truncatedApi}
                                linkAction={linkAction}
                                readonly={props.readonly}
                            />
                        ))}
                    </Collapsible>
                </div>
            )}
        </div>
    );
}

// ─── Vue « history » (liste des transactions de la base) ─────────────────────

function HistoryTransactionRow({
    transaction,
    truncatedApi,
    linkAction,
}: {
    transaction: HistoryTransaction;
    truncatedApi: string;
    linkAction: NavActionType;
}): React.ReactElement {
    return (
        <div className={`transaction${transaction.current ? ' current' : ''}`} id={`tid${transaction.utid}`}>
            <h4 className="transaction">
                <NavLink href={transaction.href}
                         action={linkAction}
                         className="title">
                    #{transaction.index}: {' '}
                    <span className="timestamp"
                          title="UTC">
                        {transaction.timestamp}
                    </span>{' '}
                    {transaction.user && (
                        <span className="user"
                              title={`user from site ${transaction.userLocation ?? ''}`}>
                            {transaction.user}
                        </span>
                    )}{' '}
                    {transaction.location && (
                        <span className="location"
                              title={transaction.requestType}>
                            {transaction.location}
                        </span>
                    )}{' '}
                    <span className="description">{transaction.description}</span>
                </NavLink>
            </h4>
            <div className="diff">
                <Collapsible title={transaction.summary}
                             level="h5"
                             defaultCollapsed={transaction.hidden}>
                    <ol>
                        {transaction.objects.map((obj, index) => (
                            <li key={index}>
                                <NavLink href={obj.url}
                                         action={linkAction}>
                                    {obj.path}
                                </NavLink>{' '}
                                {obj.classRepr}{' '}
                                <NavLink href={obj.url}
                                         action={linkAction}>
                                    <RenderedValue html={obj.repr}
                                                   truncatedApi={truncatedApi} />
                                </NavLink>
                            </li>
                        ))}
                    </ol>
                </Collapsible>
            </div>
        </div>
    );
}

function HistoryView(props: ZODBBrowserProps): React.ReactElement {
    const { t } = useTranslation();
    const linkAction = props.linkAction ?? 'redirect';
    const truncatedApi = props.truncatedApi ?? DEFAULT_TRUNCATED_API;
    const pathToOidApi = props.pathToOidApi ?? DEFAULT_PATH_TO_OID_API;
    const page = props.page ?? 0;
    const lastPage = props.lastPage ?? 0;

    return (
        <div className="zodbbrowser">
            <GoToHeading
                title={props.title ?? t('zodb.transactions', { defaultValue: 'ZODB transactions' })}
                path={props.path}
                pathToOidApi={pathToOidApi}
                linkAction={linkAction}
            />

            <div className="history">
                {page > 0 && (
                    <h4 className="paging transaction">
                        <NavLink
                            href={`#zodbbrowser_history?page=${page - 1}`}
                            action={linkAction}
                            className="title"
                        >
                            {t('zodb.newer', { defaultValue: 'Newer' })}
                        </NavLink>
                    </h4>
                )}
                {page === 0 && (
                    <div className={props.requestedTid ? 'none' : 'latest'}>
                        <h4 className="transaction">
                            <NavLink href="#zodbbrowser_history"
                                     action={linkAction}
                                     className="title">
                                {t('zodb.latest', { defaultValue: 'Latest' })}
                            </NavLink>
                        </h4>
                    </div>
                )}

                {(props.historyTransactions ?? []).map((transaction) => (
                    <HistoryTransactionRow
                        key={transaction.utid}
                        transaction={transaction}
                        truncatedApi={truncatedApi}
                        linkAction={linkAction}
                    />
                ))}

                {page < lastPage && (
                    <h4 className="paging transaction">
                        <NavLink
                            href={`#zodbbrowser_history?page=${page + 1}`}
                            action={linkAction}
                            className="title"
                        >
                            {t('zodb.older', { defaultValue: 'Older' })}
                        </NavLink>
                    </h4>
                )}
            </div>
        </div>
    );
}

// ─── Composant racine ────────────────────────────────────────────────────────

export function ZODBBrowser(props: ZODBBrowserProps): React.ReactElement {
    useEffect(() => {
        injectStylesheet();
    }, []);

    return props.view === 'history' ? <HistoryView {...props} /> : <InfoView {...props} />;
}
