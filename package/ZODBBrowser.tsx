/**
 * ZODBBrowser — ZODB browser for PyAMS (MyAMS v4 extension).
 *
 * React reimplementation of the PyAMS v2 jQuery module `zodbbrowser.js`.
 * The component is now driven by a JSON configuration (see `types.ts`)
 * instead of server-side Chameleon templates. It reproduces the historical
 * features:
 *
 *  - "go to" navigation (path → oid resolution, "g" keyboard shortcut);
 *  - collapsible/expandable sections (attributes, items, pickle, history);
 *  - automatic collapsing of overly long item lists;
 *  - on-demand expansion of truncated values;
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, NavigationHandler, ApiClient } from '@myams/core/all';
import styles from './styles/ZODBBrowser.scss?inline';
import type {
    AttributeEntry,
    BreadcrumbItem,
    ItemEntry,
    NavActionType,
    RenderedFieldValue,
    ValueLink,
    ValueList,
    ValueMapping,
    ZODBBrowserProps,
} from './types.ts';


// ─── Self-contained stylesheet injection ─────────────────────────────────────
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

// ─── Default values for server endpoints ─────────────────────────────────────
const DEFAULT_PATH_TO_OID_API = 'zodbbrowser_path_to_oid';
const DEFAULT_TRUNCATED_API = 'zodbbrowser_truncated';
const GOTO_SHORTCUT_KEY = 'g';
const ITEMS_AUTOCOLLAPSE_THRESHOLD = 30;

// ─── Common heading with "go to" field ───────────────────────────────────────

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

    // Global "g" keyboard shortcut to open the input field.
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

// ─── Internal navigation ──────────────────────────────────────────────────────

function navigateTo(target: string, type: NavActionType): void {
    NavigationHandler.execute({ type, target });
}

/**
 * Builds an absolute URL from an endpoint relative to the current page.
 *
 * ZODB endpoints (`zodbbrowser_path_to_oid`, `zodbbrowser_truncated`) are
 * resolved relative to `window.location`, as `fetch` used to do. We produce
 * an absolute URL so that the ApiClient targets it directly, without applying
 * its `baseUrl` prefix (reserved for relative MyAMS API endpoints).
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

/** Internal link triggering MyAMS navigation (instead of a page reload). */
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

// ─── Server-rendered HTML value (with "truncated" expansion) ─────────────────

interface RenderedValueProps {
    html: string;
    truncatedApi: string;
    className?: string;
    tag?: 'span' | 'div';
}

/**
 * Injects a pre-rendered HTML fragment and handles clicks on `span.truncated`
 * markers: fetches the full value through the server endpoint and replaces the
 * marker (the `zodbbrowser_truncated` behavior from v2).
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
                    /* leave the marker in place on failure */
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

// ─── Attribute/item value (rich HTML or structured link) ─────────────────────

interface FieldValueProps {
    value: RenderedFieldValue | RenderedFieldValue[];
    truncatedApi: string;
    linkAction: NavActionType;
    /** If true, internal links are rendered as text (no `<a>`).
     *  Used when a parent container already carries a global link. */
    disableLinks?: boolean;
}

/**
 * Renders the value of an attribute or item (recursively):
 *  - array: values separated by "," (links with an empty or "None" label
 *    are ignored);
 *  - string: pre-rendered HTML fragment (via {@link RenderedValue});
 *  - `ValueList` `{ items, action }`: "Label: value" list with a global link;
 *  - `ValueLink`: structured link triggering MyAMS navigation;
 *  - `ValueMapping`: object `{ key: value }` rendered as "key: value" line by
 *    line, the value itself possibly being a mapping (nesting).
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
    // "List with global action" structure `{ items, action }`: each entry of
    // `items` is rendered as "Label: value" (separated by line breaks) and the
    // whole list carries the `action` link if present.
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
    // "Mapping" object `{ key: value }` (possibly nested).
    return <MappingView value={value}
                        truncatedApi={truncatedApi}
                        linkAction={linkAction}
                        disableLinks={disableLinks} />;
}

/** True if the value is a {@link ValueLink} whose label is empty or "None". */
function isEmptyLink(value: RenderedFieldValue): boolean {
    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value)
        && typeof (value as ValueLink).label === 'string'
        && ((value as ValueLink).label === '' || (value as ValueLink).label === 'None');
}

/** True if the value (or every entry of an array) is an "empty" link. */
function valueIsEmpty(value: RenderedFieldValue | RenderedFieldValue[]): boolean {
    if (Array.isArray(value)) {
        return value.every((item) => isEmptyLink(item));
    }
    return isEmptyLink(value);
}

/**
 * Distinguishes a {@link ValueLink} (an object with a `label` property of type
 * string) from a "mapping" object `{ key: ValueLink }`.
 */
function isValueLink(value: ValueLink | ValueMapping): value is ValueLink {
    return typeof (value as ValueLink).label === 'string';
}

/**
 * Recognizes the {@link ValueList} structure `{ items, action }` (presence of an
 * `items` property, whether it is a single mapping object or an array).
 */
function isValueList(value: ValueLink | ValueList | ValueMapping): value is ValueList {
    return typeof value === 'object' && value !== null && 'items' in value;
}

// ─── Recursive "key: value" mapping ──────────────────────────────────────────

interface MappingViewProps {
    value: ValueMapping;
    truncatedApi: string;
    linkAction: NavActionType;
    disableLinks?: boolean;
}

/**
 * Renders a {@link ValueMapping}: each entry is displayed as "key: value", the
 * lines being separated by line breaks. An empty key (`""`) or "None" does not
 * display a prefix; entries whose value is empty (links with an empty or "None"
 * label) are ignored. The value is rendered recursively, which supports nested
 * mappings.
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

// ─── "Label: value" list with a global action ────────────────────────────────

interface ValueListViewProps {
    list: ValueList;
    truncatedApi: string;
    linkAction: NavActionType;
    disableLinks?: boolean;
}

/**
 * Renders a {@link ValueList}: each entry of `items` (a possibly nested mapping)
 * is rendered recursively as "Label: value" via {@link FieldValue}, entries
 * being separated by line breaks. The whole list is wrapped in the `action`
 * link if present; in that case internal links are disabled (no nested `<a>`).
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

// ─── Structured link (text + navigation action) ──────────────────────────────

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

// ─── "Attributes" section with filtering ─────────────────────────────────────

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

// ─── "Items" section ──────────────────────────────────────────────────────────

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

// ─── "info" view (object browser) ─────────────────────────────────────────────

function InfoView(props: ZODBBrowserProps): React.ReactElement {
    const { t } = useTranslation();
    const linkAction = props.linkAction ?? 'redirect';
    const truncatedApi = props.truncatedApi ?? DEFAULT_TRUNCATED_API;
    const pathToOidApi = props.pathToOidApi ?? DEFAULT_PATH_TO_OID_API;

    // Filtering state: set of checked attributes.
    const allNames = useMemo(() => (props.attributes ?? []).map((attr) => attr.name), [props.attributes]);
    const [checked, setChecked] = useState<Set<string>>(() => new Set(allNames));

    useEffect(() => {
        setChecked(new Set(allNames));
    }, [allNames]);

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

        </div>
    );
}


// ─── Root component ───────────────────────────────────────────────────────────

export function ZODBBrowser(props: ZODBBrowserProps): React.ReactElement {
    useEffect(() => {
        injectStylesheet();
    }, []);

    return <InfoView {...props} />;
}
