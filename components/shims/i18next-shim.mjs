/**
 * i18next shim for MyAMS extensions.
 * Resolves the i18next instance from the global scope (provided by the webpack host).
 * Ensures that all extensions share the same i18next instance as the core.
 */
const i18next = window.__myams_shared__.i18next;
export default i18next;
export const {
  addResourceBundle,
  changeLanguage,
  dir,
  exists,
  getFixedT,
  hasLoadedNamespace,
  init,
  isInitialized,
  language,
  languages,
  loadLanguages,
  loadNamespaces,
  t,
  use,
} = i18next;
