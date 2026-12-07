"use client";

import type { ReactNode } from "react";
import { LanguageSwitcher } from "../../atoms/LanguageSwitcher";
import { useT } from "../../../i18n/LocaleProvider";
import styles from "./TeamTemplate.module.scss";

interface TeamTemplateProps {
  children: ReactNode;
}

export const TeamTemplate = ({ children }: TeamTemplateProps) => {
  const t = useT();

  return (
    <>
      <a className={styles.skipLink} href="#main-content">
        {t("common.skipToContent")}
      </a>
      <header className={styles.localeHeader}>
        <LanguageSwitcher />
      </header>
      <main className={styles.page} id="main-content">
        {children}
      </main>
    </>
  );
};
