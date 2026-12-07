import { en, type MessageKey } from "./en";
import { hy } from "./hy";
import type { Locale } from "./config";

export type TranslationValues = Record<string, string | number>;
export type Translator = (
  key: MessageKey,
  values?: TranslationValues,
) => string;

export const createTranslator = (locale: Locale): Translator => {
  const dictionary = locale === "hy" ? hy : en;

  return (key, values) =>
    dictionary[key].replace(/\{\{(\w+)\}\}/g, (placeholder, name: string) =>
      values?.[name] === undefined ? placeholder : String(values[name]),
    );
};
