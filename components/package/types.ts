/**
 * JSON data contract of the ZODBBrowser component.
 *
 * These types describe the configuration that the PyAMS server must provide
 * (via `@ui_config(component='pyams.zodbbrowser', ...)`) to feed the ZODB
 * browser. They replace the old Chameleon templates (.pt) of PyAMS v2: all
 * values that used to be rendered server-side into HTML are now transmitted
 * as JSON.
 *
 * Two display modes are supported through the `view` property:
 *  - `'info'`    : object browser (formerly zodbinfo.pt)
 *
 * "Rich" values (object renderings, diffs, representations) remain HTML
 * fragments pre-rendered by the server (the `IValueRenderer` adapter) and are
 * injected as-is: they are typed as `string` and marked as "HTML".
 */

/** Navigation action type used for internal links. */
export type NavActionType = 'redirect' | 'content' | 'modal';

/** Breadcrumb item (path of the current object). */
export interface BreadcrumbItem {
    /** Displayed label. */
    label: string;
    /** Navigation target (URL/hash). If absent, the item is plain text. */
    target?: string;
}

/** Properties of a navigation action associated with a value. */
export interface ValueAction {
    /** Target URL of the navigation, relative to the current page. */
    target: string;
    /** Navigation type. If absent, inherits the component's global `linkAction`. */
    type?: NavActionType;
    /** CSS class(es) applied to the link. */
    className?: string;
    /** Tooltip of the link. */
    title?: string;
}

/** "Link" value: text to display and the associated navigation action. */
export interface ValueLink {
    /** Displayed link text. */
    label: string;
    /** Navigation action triggered on click. If absent/null, the value is
     *  displayed without a link. */
    action?: ValueAction | null;
}

/**
 * "Mapping" entry: an object whose each key is a label and each value a
 * {@link RenderedFieldValue} (or a list of such values). Used when an
 * attribute value is an object `{ key: { label, action } }` (e.g. a catalog
 * index), `{ key: [{ label, action }, …] }` (e.g. `_utility_registrations`)
 * or a nested mapping `{ key: { subKey: … } }`. Rendering is recursive; an
 * empty key (`""`) does not display a prefix.
 */
export interface ValueMapping {
    [key: string]: RenderedFieldValue | RenderedFieldValue[];
}

/**
 * "List with a global action" value: a list of `items` entries (each a mapping
 * `{ label: ValueLink }` rendered as "Label: value"), the whole list being
 * possibly rendered as a single link through the `action` property.
 */
/**
 * List entries: either a single mapping `{ label: ValueLink }`, or a list of
 * such mappings.
 */
export interface ValueList {
    /** List entries, displayed as "Label: value" and separated by line
     *  breaks. */
    items: ValueMapping | ValueMapping[];
    /** Navigation action applied to the whole list. If absent/null, the list
     *  is displayed without a link. */
    action?: ValueAction | null;
}

/**
 * Value of an attribute or of a container item.
 *
 *  - `string`: "rich" HTML fragment pre-rendered by the server (rendered
 *    as-is, handles `span.truncated` markers);
 *  - `ValueLink`: structured link (text + navigation action), handled by the
 *    MyAMS navigation handler;
 *  - `ValueMapping`: object `{ key: ValueLink }`, the key serving as a label
 *    and the value as a navigation link;
 *  - `ValueList`: list `{ items, action }` rendered as "Label: value" with a
 *    single link covering the whole set.
 */
export type RenderedFieldValue = string | ValueLink | ValueList | ValueMapping;

/** Attribute of a persistent object. */
export interface AttributeEntry {
    /** Attribute name (also used as the history filtering key). */
    name: string;
    /** Value rendered by the server (rich HTML or structured link). */
    value: RenderedFieldValue;
}

/** Item of a container (mapping, BTree…). */
export interface ItemEntry {
    /** Item key: plain text, or a structured value (link, list of links…)
     *  rendered through the same mechanism as values. */
    name: string | RenderedFieldValue | RenderedFieldValue[];
    /** Value rendered by the server (rich HTML or structured link). */
    value: RenderedFieldValue | RenderedFieldValue[];
}

/** Properties (JSON configuration) of the ZODBBrowser component. */
export interface ZODBBrowserProps {
    /** Display mode. Default: `'info'`. */
    view?: 'info' | 'history';

    /** Navigation type applied to internal links. Default: `'redirect'`. */
    linkAction?: NavActionType;
    /** Path → oid resolution endpoint. Default: `'zodbbrowser_path_to_oid'`. */
    pathToOidApi?: string;
    /** Truncated-value expansion endpoint. Default: `'zodbbrowser_truncated'`. */
    truncatedApi?: string;

    // ── Heading (common) ──────────────────────────────────────────────────────
    /** Path of the current object (initial value of the "go to" field). */
    path?: string;
    /** Structured breadcrumb (`info` mode). */
    breadcrumbs?: BreadcrumbItem[];
    /** Heading title (`history` mode, e.g. "ZODB transactions"). */
    title?: string;

    // ── `info` mode ───────────────────────────────────────────────────────────
    /** Pickle size in bytes. */
    pickleSize?: number;
    /** Type of the object. */
    objectType?: string;
    /** True if viewing the most recent state. */
    latest?: boolean;
    /** tid of the displayed state (hexadecimal). */
    stateTid?: string;
    /** Human-readable representation of the state tid. */
    stateTidNice?: string;
    /** Human-readable representation of the requested tid. */
    requestedTidNice?: string;
    /** List of attributes (null = hidden section, [] = none). */
    attributes?: AttributeEntry[] | null;
    /** Object loading error message. */
    attributesError?: string;
    /** List of container items (null = not a container). */
    items?: ItemEntry[] | null;
    /** Raw data of the disassembled pickle. */
    pickleData?: string;
    /** Hexadecimal oid of the object ("Latest" link). */
    objectIdHex?: string;
    /** Requested tid (presence = viewing a historical state). */
    requestedTid?: string;
    /** True if the database is read-only (disables rollback). */
    readonly?: boolean;
}
