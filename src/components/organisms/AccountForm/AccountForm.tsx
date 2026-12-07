"use client";

import { useActionState } from "react";
import { Button } from "../../atoms/Button";
import { useT } from "../../../i18n/LocaleProvider";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { editOwnNameAction } from "../../../lib/actions";
import type { FormActionState } from "../../../types/auth";
import styles from "./AccountForm.module.scss";

interface AccountFormProps {
  displayName: string;
}

const initialState: FormActionState = { message: "" };

export const AccountForm = ({ displayName }: AccountFormProps) => {
  const t = useT();
  const [state, formAction, pending] = useActionState(
    editOwnNameAction,
    initialState,
  );
  const message = getLocalizedMessage(state.message, t);

  return (
    <form className={styles.form} action={formAction}>
      <label htmlFor="account-display-name">{t("auth.name")}</label>
      <input
        id="account-display-name"
        name="displayName"
        type="text"
        autoComplete="name"
        maxLength={60}
        defaultValue={displayName}
        required
      />
      <p>{t("auth.nameHint")}</p>
      <Button type="submit" disabled={pending}>
        {pending ? t("account.saving") : t("account.save")}
      </Button>
      <p
        role={message.severity === "error" ? "alert" : "status"}
        aria-live={message.severity === "error" ? "assertive" : "polite"}
      >
        {message.text}
      </p>
    </form>
  );
};
