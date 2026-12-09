import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import es from './locales/es';
import en from './locales/en';
import pt from './locales/pt';

// Idioma guardado en el navegador si existe
const getSavedLanguage = (): string => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem('app_language');
      if (saved) {
        const code = saved.slice(0, 2).toLowerCase();
        if (code === 'es' || code === 'en' || code === 'pt') return code;
      }
    } catch {
      // Ignorar restricciones de almacenamiento
    }
  }
  return 'es';
};

// Recursos de traducción completos para todo el sistema
const resources = {
  es: { translation: es },
  en: { translation: en },
  pt: { translation: pt },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getSavedLanguage(),
    fallbackLng: 'es',
    supportedLngs: ['es', 'en', 'pt'],
    load: 'languageOnly',
    nonExplicitSupportedLngs: true,
    cleanCode: true,
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

// Escuchar cambios de idioma para persistir en localStorage si estamos en web
i18n.on('languageChanged', (lng) => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const code = (lng || 'es').slice(0, 2).toLowerCase();
      window.localStorage.setItem('app_language', code);
    } catch {
      // Ignorar restricciones de almacenamiento
    }
  }
});

export default i18n;
