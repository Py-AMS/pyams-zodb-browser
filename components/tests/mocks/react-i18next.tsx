/**
 * Mock de `react-i18next` pour les tests unitaires.
 *
 * `t(key, { defaultValue })` retourne la valeur par défaut si fournie, sinon la
 * clé — suffisant pour vérifier le rendu sans initialiser i18next.
 */
interface TOptions {
  defaultValue?: string;
  [key: string]: unknown;
}

export function useTranslation(): {
  t: (key: string, options?: TOptions) => string;
  i18n: { language: string; changeLanguage: () => Promise<void> };
} {
  return {
    t: (key: string, options?: TOptions): string => {
      let value = options?.defaultValue ?? key;
      if (options) {
        for (const [name, replacement] of Object.entries(options)) {
          if (name === 'defaultValue') {
            continue;
          }
          value = value.replace(`{{${name}}}`, String(replacement));
        }
      }
      return value;
    },
    i18n: { language: 'en', changeLanguage: (): Promise<void> => Promise.resolve() },
  };
}

export const initReactI18next = {
  type: '3rdParty' as const,
  init: (): void => {},
};
