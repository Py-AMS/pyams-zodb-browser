/**
 * Contrat de données JSON du composant ZODBBrowser.
 *
 * Ces types décrivent la configuration que le serveur PyAMS doit fournir
 * (via `@ui_config(component='pyams.zodbbrowser', ...)`) pour alimenter le
 * navigateur ZODB. Ils remplacent les anciens templates Chameleon (.pt) de
 * PyAMS v2 : toutes les valeurs autrefois rendues côté serveur dans le HTML
 * sont désormais transmises en JSON.
 *
 * Deux modes d'affichage sont supportés via la propriété `view` :
 *  - `'info'`    : navigateur d'un objet (anciennement zodbinfo.pt)
 *  - `'history'` : liste des transactions de la base (anciennement zodbhistory.pt)
 *
 * Les valeurs « riches » (rendus d'objets, diffs, représentations) restent des
 * fragments HTML pré-rendus par le serveur (adaptateur `IValueRenderer`) et sont
 * injectés tels quels : elles sont typées comme `string` et marquées « HTML ».
 */

/** Type d'action de navigation utilisé pour les liens internes. */
export type NavActionType = 'redirect' | 'content' | 'modal';

/** Élément de fil d'Ariane (chemin de l'objet courant). */
export interface BreadcrumbItem {
    /** Libellé affiché. */
    label: string;
    /** Cible de navigation (URL/hash). Si absent, l'élément est du texte simple. */
    target?: string;
}

/** Propriétés d'une action de navigation associée à une valeur. */
export interface ValueAction {
    /** URL cible de la navigation, relative à la page courante. */
    target: string;
    /** Type de navigation. Si absent, hérite du `linkAction` global du composant. */
    type?: NavActionType;
    /** Classe(s) CSS appliquée(s) au lien. */
    className?: string;
    /** Info-bulle du lien. */
    title?: string;
}

/** Valeur « lien » : texte à afficher et action de navigation associée. */
export interface ValueLink {
    /** Texte affiché du lien. */
    label: string;
    /** Action de navigation déclenchée au clic. Si absente/nulle, la valeur est
     *  affichée sans lien. */
    action?: ValueAction | null;
}

/**
 * Entrée « mapping » : objet dont chaque clé est un libellé et chaque valeur
 * une {@link RenderedFieldValue} (ou une liste de telles valeurs). Utilisé
 * lorsque la valeur d'un attribut est un objet `{ clé: { label, action } }`
 * (p. ex. index de catalogue), `{ clé: [{ label, action }, …] }` (p. ex.
 * `_utility_registrations`) ou un mapping imbriqué `{ clé: { sousClé: … } }`.
 * Le rendu est récursif ; une clé vide (`""`) n'affiche pas de préfixe.
 */
export interface ValueMapping {
    [key: string]: RenderedFieldValue | RenderedFieldValue[];
}

/**
 * Valeur « liste avec action globale » : une liste d'entrées `items` (chacune
 * un mapping `{ libellé: ValueLink }` rendu sous la forme « Libellé : valeur »),
 * l'ensemble de la liste étant éventuellement rendu comme un lien unique via
 * la propriété `action`.
 */
/**
 * Entrées de la liste : soit un mapping unique `{ libellé: ValueLink }`,
 * soit une liste de tels mappings.
 */
export interface ValueList {
    /** Entrées de la liste, affichées « Libellé : valeur » et séparées par des
     *  sauts de ligne. */
    items: ValueMapping | ValueMapping[];
    /** Action de navigation appliquée à l'ensemble de la liste. Si absente/nulle,
     *  la liste est affichée sans lien. */
    action?: ValueAction | null;
}

/**
 * Valeur d'un attribut ou d'un élément de conteneur.
 *
 *  - `string` : fragment HTML « riche » pré-rendu par le serveur (rendu tel
 *    quel, gère les marqueurs `span.truncated`) ;
 *  - `ValueLink` : lien structuré (texte + action de navigation), pris en
 *    charge par le gestionnaire de navigation MyAMS ;
 *  - `ValueMapping` : objet `{ clé: ValueLink }`, la clé servant de libellé et
 *    la valeur de lien de navigation ;
 *  - `ValueList` : liste `{ items, action }` rendue « Libellé : valeur » avec un
 *    lien unique portant sur l'ensemble.
 */
export type RenderedFieldValue = string | ValueLink | ValueList | ValueMapping;

/** Attribut d'un objet persistant. */
export interface AttributeEntry {
    /** Nom de l'attribut (sert aussi de clé de filtrage de l'historique). */
    name: string;
    /** Valeur rendue par le serveur (HTML riche ou lien structuré). */
    value: RenderedFieldValue;
}

/** Élément d'un conteneur (mapping, BTree…). */
export interface ItemEntry {
    /** Clé de l'élément : texte simple, ou valeur structurée (lien, liste de
     *  liens…) rendue via le même mécanisme que les valeurs. */
    name: string | RenderedFieldValue | RenderedFieldValue[];
    /** Valeur rendue par le serveur (HTML riche ou lien structuré). */
    value: RenderedFieldValue | RenderedFieldValue[];
}

/** Ligne de différence (diff) au sein d'une transaction, en mode `info`. */
export interface DiffItem {
    /** Nom de l'attribut concerné (sert au filtrage par attribut). */
    name: string;
    /** Représentation HTML de la différence. */
    html: string;
}

/** Informations nécessaires au retour arrière (rollback) d'une transaction. */
export interface RollbackInfo {
    /** Identifiant de l'objet (oid). */
    oid: string;
    /** Transaction actuellement visualisée (tid courant), peut être vide. */
    tid?: string;
    /** Transaction cible du retour arrière (rtid). */
    rtid: string;
    /** URL de soumission du formulaire de rollback (POST). */
    action: string;
}

/** Transaction listée dans la section « History » du mode `info`. */
export interface TransactionEntry {
    /** tid non signé (hexadécimal) — utilisé pour l'ancre `tid…`. */
    utid: string;
    /** Numéro d'index de la transaction. */
    index: number;
    /** Lien vers cet objet à cette transaction. */
    href: string;
    /** Lien « voir l'enregistrement de transaction ». */
    recordHref?: string;
    /** Horodatage UTC. */
    timestamp: string;
    /** Identifiant de l'utilisateur. */
    user?: string;
    /** Localisation de l'utilisateur (info-bulle). */
    userLocation?: string;
    /** Localisation / chemin de la requête. */
    location?: string;
    /** Type de requête (info-bulle). */
    requestType?: string;
    /** Description de la transaction. */
    description?: string;
    /** Vrai si c'est la transaction courante. */
    current?: boolean;
    /** Message d'erreur de chargement de l'état historique. */
    error?: string;
    /** Lignes de diff structurées (permettent le filtrage par attribut). */
    diff?: DiffItem[];
    /** Bloc de rollback (absent si lecture seule ou première ligne). */
    rollback?: RollbackInfo;
}

/** Objet modifié référencé par une transaction, en mode `history`. */
export interface HistoryObject {
    /** Lien vers l'objet. */
    url: string;
    /** Chemin de l'objet. */
    path: string;
    /** Représentation de la classe. */
    classRepr: string;
    /** Représentation de l'objet (HTML). */
    repr: string;
}

/** Transaction listée en mode `history`. */
export interface HistoryTransaction {
    /** tid non signé (hexadécimal). */
    utid: string;
    /** Numéro d'index. */
    index: number;
    /** Lien vers la transaction. */
    href: string;
    /** Horodatage UTC. */
    timestamp: string;
    /** Identifiant de l'utilisateur. */
    user?: string;
    /** Localisation de l'utilisateur. */
    userLocation?: string;
    /** Localisation de la requête. */
    location?: string;
    /** Type de requête. */
    requestType?: string;
    /** Description. */
    description?: string;
    /** Vrai si c'est la transaction courante. */
    current?: boolean;
    /** Résumé de la transaction (titre de la section dépliable). */
    summary: string;
    /** Vrai si la section diff est repliée par défaut. */
    hidden?: boolean;
    /** Objets modifiés par la transaction. */
    objects: HistoryObject[];
}

/** Propriétés (configuration JSON) du composant ZODBBrowser. */
export interface ZODBBrowserProps {
    /** Mode d'affichage. Défaut : `'info'`. */
    view?: 'info' | 'history';

    /** Type de navigation appliqué aux liens internes. Défaut : `'redirect'`. */
    linkAction?: NavActionType;
    /** Endpoint de résolution chemin → oid. Défaut : `'zodbbrowser_path_to_oid'`. */
    pathToOidApi?: string;
    /** Endpoint d'expansion des valeurs tronquées. Défaut : `'zodbbrowser_truncated'`. */
    truncatedApi?: string;

    // ── En-tête (commun) ──────────────────────────────────────────────────────
    /** Chemin de l'objet courant (valeur initiale du champ « go to »). */
    path?: string;
    /** Fil d'Ariane structuré (mode `info`). */
    breadcrumbs?: BreadcrumbItem[];
    /** Titre de l'en-tête (mode `history`, ex. « ZODB transactions »). */
    title?: string;

    // ── Mode `info` ───────────────────────────────────────────────────────────
    /** Taille du pickle en octets. */
    pickleSize?: number;
    /** Type de l'objet. */
    objectType?: string;
    /** Vrai si l'on visualise l'état le plus récent. */
    latest?: boolean;
    /** tid de l'état affiché (hexadécimal). */
    stateTid?: string;
    /** Représentation lisible du tid de l'état. */
    stateTidNice?: string;
    /** Représentation lisible du tid demandé. */
    requestedTidNice?: string;
    /** Liste des attributs (null = section masquée, [] = aucun). */
    attributes?: AttributeEntry[] | null;
    /** Message d'erreur de chargement de l'objet. */
    attributesError?: string;
    /** Liste des éléments du conteneur (null = pas un conteneur). */
    items?: ItemEntry[] | null;
    /** Données brutes du pickle désassemblé. */
    pickleData?: string;
    /** Historique des transactions de l'objet. */
    transactions?: TransactionEntry[];
    /** oid hexadécimal de l'objet (lien « Latest »). */
    objectIdHex?: string;
    /** tid demandé (présence = visualisation d'un état historique). */
    requestedTid?: string;
    /** Vrai si la base est en lecture seule (désactive le rollback). */
    readonly?: boolean;

    // ── Mode `history` ────────────────────────────────────────────────────────
    /** Numéro de page courant. */
    page?: number;
    /** Numéro de la dernière page. */
    lastPage?: number;
    /** Transactions de la base. */
    historyTransactions?: HistoryTransaction[];
}
