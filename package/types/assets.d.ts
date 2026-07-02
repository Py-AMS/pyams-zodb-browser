/**
 * Déclarations TypeScript pour les imports d'assets non-JS.
 *
 * L'import `*.scss?inline` retourne la feuille de style compilée (CSS)
 * sous forme de chaîne de caractères, prête à être injectée dans le DOM.
 */
declare module '*.scss?inline' {
    const css: string;
    export default css;
}
