import type { Locale } from "./config";
import { createTranslator } from "./translate";
import type { MessageKey } from "./en";

const formatLocale: Record<Locale, string> = {
  hy: "hy-AM",
  en: "en-GB",
};

const monthKeys = [
  "date.month.january",
  "date.month.february",
  "date.month.march",
  "date.month.april",
  "date.month.may",
  "date.month.june",
  "date.month.july",
  "date.month.august",
  "date.month.september",
  "date.month.october",
  "date.month.november",
  "date.month.december",
] as const satisfies readonly MessageKey[];

const weekdayKeys = [
  "date.weekday.sunday",
  "date.weekday.monday",
  "date.weekday.tuesday",
  "date.weekday.wednesday",
  "date.weekday.thursday",
  "date.weekday.friday",
  "date.weekday.saturday",
] as const satisfies readonly MessageKey[];

const toDate = (value: string | Date): Date =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00.000Z`)
    : new Date(value);

export const formatDate = (
  value: string | Date,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string => {
  const date = toDate(value);
  const formatter = new Intl.DateTimeFormat(
    locale === "hy" ? "en-GB" : formatLocale[locale],
    {
      calendar: "gregory",
      timeZone: "UTC",
      ...options,
    },
  );

  if (locale !== "hy") {
    return formatter.format(date);
  }

  const t = createTranslator(locale);

  return formatter
    .formatToParts(date)
    .map((part) => {
      if (part.type === "month") {
        return t(monthKeys[date.getUTCMonth()]);
      }

      if (part.type === "weekday") {
        return t(weekdayKeys[date.getUTCDay()]);
      }

      return part.value;
    })
    .join("");
};

export const formatDateTime = (
  value: string | Date,
  locale: Locale,
): string =>
  formatDate(value, locale, {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
  });

export const formatCount = (
  count: number,
  locale: Locale,
  forms: { one: string; other: string },
): string => {
  const category = new Intl.PluralRules(formatLocale[locale]).select(count);
  const template = category === "one" ? forms.one : forms.other;
  return template.replace(
    "{{count}}",
    new Intl.NumberFormat(formatLocale[locale]).format(count),
  );
};
