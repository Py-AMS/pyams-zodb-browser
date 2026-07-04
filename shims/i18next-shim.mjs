/**
 * Shim i18next pour les extensions MyAMS.
 * Résout l'instance i18next depuis le scope global (fourni par le host webpack).
 * Garantit que toutes les extensions partagent la même instance i18next que le core.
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
