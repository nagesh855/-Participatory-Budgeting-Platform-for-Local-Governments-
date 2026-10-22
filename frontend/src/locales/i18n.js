import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import hi from '@/locales/hi.json';
import te from '@/locales/te.json';

const supportedLocales = ['en', 'hi', 'te'];
const storedLocale = (() => {
  try {
    const saved = localStorage.getItem('civic-locale');
    return supportedLocales.includes(saved) ? saved : null;
  } catch {
    return null;
  }
})();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    te: { translation: te }
  },
  lng: storedLocale || 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false
  }
});

i18n.on('languageChanged', (language) => {
  const locale = supportedLocales.includes(language) ? language : language.split('-')[0];
  try { localStorage.setItem('civic-locale', locale); } catch { /* The locale remains active for this session. */ }
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
});
if (typeof document !== 'undefined') document.documentElement.lang = storedLocale || 'en';

export default i18n;
