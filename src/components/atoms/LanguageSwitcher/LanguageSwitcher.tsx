"use client";

import { useState } from "react";
import { setLocaleAction } from "../../../i18n/actions";
import type { Locale } from "../../../i18n/config";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import styles from "./LanguageSwitcher.module.scss";

const localeLabel = (locale: Locale, t: ReturnType<typeof useT>): string =>
  locale === "hy" ? t("language.armenian") : t("language.english");

export const LanguageSwitcher = () => {
  const { locale, setLocale } = useLocale();
  const t = useT();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const selectLocale = async (nextLocale: Locale): Promise<void> => {
    if (pending || nextLocale === locale) {
      return;
    }

    setPending(true);
    setFailed(false);
    try {
      await setLocaleAction(nextLocale);
      setLocale(nextLocale);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles.container}>
      <nav className={styles.options} aria-label={t("language.label")}>
        {(["hy", "en"] as const).map((option) => (
          <button
            className={styles.option}
            type="button"
            lang={option}
            aria-pressed={locale === option}
            aria-busy={pending}
            disabled={pending}
            key={option}
            onClick={() => void selectLocale(option)}
          >
            {localeLabel(option, t)}
          </button>
        ))}
      </nav>
      {failed && (
        <p className={styles.message} role="alert">
          {t("language.saveError")}
        </p>
      )}
    </div>
  );
};
