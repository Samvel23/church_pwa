"use client";

import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import { logoutAction } from "../../../lib/actions";
import { Button } from "../../atoms/Button";
import styles from "./PendingApproval.module.scss";

interface PendingApprovalProps {
  name: string;
  disabled?: boolean;
}

export const PendingApproval = ({
  name,
  disabled = false,
}: PendingApprovalProps) => {
  const { locale } = useLocale();
  const t = useT();

  return (
    <section className={styles.pending} aria-labelledby="pending-heading">
      <p className={styles.eyebrow}>
        {t(disabled ? "pending.disabledEyebrow" : "pending.eyebrow")}
      </p>
      <h1 id="pending-heading">
        {t(disabled ? "pending.disabledTitle" : "pending.title")}
      </h1>
      <p>
        <span lang={getTextLocale(name, locale)}>{name}</span>
        {t(disabled ? "pending.disabledMessage" : "pending.message", {
          name: "",
        })}
      </p>
      <form action={logoutAction}>
        <Button type="submit" variant="secondary">
          {t("common.signOut")}
        </Button>
      </form>
    </section>
  );
};
