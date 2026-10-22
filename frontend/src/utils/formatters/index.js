import i18n from '@/locales/i18n.js';

const localeFor = (locale = i18n.resolvedLanguage || i18n.language || 'en') => {
  const language = locale.split('-')[0];
  return ({ en: 'en-IN', hi: 'hi-IN', te: 'te-IN' })[language] || 'en-IN';
};

export function formatCurrency(value, locale) {
  return new Intl.NumberFormat(localeFor(locale), { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export function formatNumber(value, locale) {
  return new Intl.NumberFormat(localeFor(locale), { maximumFractionDigits: 2 }).format(Number(value || 0));
}

export function formatDate(value, locale, options = { dateStyle: 'medium' }) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(localeFor(locale), options).format(date);
}

export function formatDateTime(value, locale) {
  return formatDate(value, locale, { dateStyle: 'medium', timeStyle: 'short' });
}
