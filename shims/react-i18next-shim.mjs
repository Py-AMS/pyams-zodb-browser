/**
 * Shim react-i18next pour les extensions MyAMS.
 * Résout react-i18next depuis le scope global (fourni par le host webpack).
 */
const ReactI18next = window.__myams_shared__.ReactI18next;
export default ReactI18next;
export const {
  I18nContext,
  I18nextProvider,
  Trans,
  TransWithoutContext,
  Translation,
  getDefaults,
  getI18n,
  initReactI18next,
  setDefaults,
  setI18n,
  useSSR,
  useTranslation,
  withSSR,
  withTranslation,
} = ReactI18next;
