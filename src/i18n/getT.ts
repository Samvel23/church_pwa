import type { Locale } from "./config";
import { createTranslator } from "./translate";

export const getT = (locale: Locale) => createTranslator(locale);
