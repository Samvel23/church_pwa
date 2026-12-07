import type { Locale } from "./config";

export const getTextLocale = (
  text: string,
  fallback: Locale,
): Locale => {
  const hasArmenian = /[\u0531-\u0556\u0561-\u0587]/u.test(text);
  const hasLatin = /[A-Za-z]/.test(text);

  if (hasArmenian !== hasLatin) {
    return hasArmenian ? "hy" : "en";
  }

  return fallback;
};
