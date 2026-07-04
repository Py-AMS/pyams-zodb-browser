/**
 * Shim react/jsx-runtime pour les extensions MyAMS.
 *
 * La « runtime JSX automatique » (jsx/jsxs/jsxDEV) n'a PAS la même signature
 * que `React.createElement` :
 *
 *   jsx(type, { ...props, children }, key)
 *   createElement(type, { ...props }, ...children)
 *
 * Avec la runtime automatique, les enfants sont fournis dans `props.children`
 * et la clé (`key`) est passée en 3ᵉ argument. On ne peut donc PAS aliaser
 * directement `jsx`/`jsxs` sur `React.createElement` : le 3ᵉ argument (la clé)
 * serait interprété comme un enfant et écraserait `props.children`. Résultat :
 * tous les éléments d'une liste `.map(..., key=...)` perdent leur contenu et
 * n'affichent plus que la valeur de leur clé.
 *
 * On réimplémente donc jsx/jsxs/jsxDEV en déléguant à `createElement` tout en
 * conservant les enfants présents dans `props.children` et en réinjectant la
 * clé dans la configuration (createElement extrait `key` de la config).
 */
const React = window.__myams_shared__.React;

function jsx(type, config, maybeKey) {
    const props = maybeKey === undefined ? config : { ...config, key: maybeKey };
    return React.createElement(type, props);
}

export { jsx, jsx as jsxs, jsx as jsxDEV };
export const Fragment = React.Fragment;
