export const defaultLocale = Intl.getCanonicalLocales(process.env.DOCS_DEFAULT_LOCALE || 'en')[0];
export const locales = Intl.getCanonicalLocales(
  (process.env.DOCS_LOCALES || defaultLocale).split(',').map(value => value.trim()).filter(Boolean),
);

export function resolveLocale(value) {
  const [code] = Intl.getCanonicalLocales(value || defaultLocale);
  if (locales.includes(code)) return code;
  const matches = locales.filter(locale => locale.split('-')[0] === code);
  if (matches.length === 1) return matches[0];
  throw Error('Unknown or ambiguous documentation locale: ' + code);
}

export function localeSlug(locale, path) {
  return [locale === defaultLocale ? '' : locale.toLowerCase(), path].filter(Boolean).join('/');
}
