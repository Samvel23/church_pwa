export const locales = ["hy", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";
export const localeCookieName = "church-program-locale";
export const localeCookieMaxAge = 60 * 60 * 24 * 365;

export const isLocale = (value: string | undefined): value is Locale =>
  locales.some((locale) => locale === value);
