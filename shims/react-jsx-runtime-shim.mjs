/**
 * react/jsx-runtime shim for MyAMS extensions.
 *
 * The "automatic JSX runtime" (jsx/jsxs/jsxDEV) does NOT have the same
 * signature as `React.createElement`:
 *
 *   jsx(type, { ...props, children }, key)
 *   createElement(type, { ...props }, ...children)
 *
 * With the automatic runtime, children are provided in `props.children` and
 * the key (`key`) is passed as the 3rd argument. We therefore CANNOT alias
 * `jsx`/`jsxs` directly onto `React.createElement`: the 3rd argument (the key)
 * would be interpreted as a child and would overwrite `props.children`. As a
 * result, every element of a `.map(..., key=...)` list loses its content and
 * only displays the value of its key.
 *
 * We therefore reimplement jsx/jsxs/jsxDEV by delegating to `createElement`
 * while keeping the children present in `props.children` and re-injecting the
 * key into the configuration (createElement extracts `key` from the config).
 */
const React = window.__myams_shared__.React;

function jsx(type, config, maybeKey) {
    const props = maybeKey === undefined ? config : { ...config, key: maybeKey };
    return React.createElement(type, props);
}

export { jsx, jsx as jsxs, jsx as jsxDEV };
export const Fragment = React.Fragment;
