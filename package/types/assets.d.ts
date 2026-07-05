/**
 * TypeScript declarations for non-JS asset imports.
 *
 * The `*.scss?inline` import returns the compiled stylesheet (CSS) as a
 * string, ready to be injected into the DOM.
 */
declare module '*.scss?inline' {
    const css: string;
    export default css;
}
