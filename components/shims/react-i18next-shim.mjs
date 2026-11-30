/**
 * react-i18next shim for MyAMS extensions.
 * Resolves react-i18next from the global scope (provided by the webpack host).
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
