"use client";

import { useActionState } from "react";
import { Button } from "../../atoms/Button";
import { createAnnouncementAction } from "../../../lib/program-actions";
import type { ProgramActionState } from "../../../types/program";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { useT } from "../../../i18n/LocaleProvider";
import styles from "./AnnouncementForm.module.scss";

const initialState: ProgramActionState = { message: "" };

export const AnnouncementForm = () => {
  const t = useT();
  const [state, formAction, pending] = useActionState(
    createAnnouncementAction,
    initialState,
  );
  const message = getLocalizedMessage(state.message, t);

  return (
    <form className={styles.form} action={formAction}>
      <label>
        {t("announcements.titleLabel")}
        <input name="title" type="text" maxLength={200} required />
      </label>
      <label>
        {t("announcements.messageLabel")}
        <textarea name="body" rows={4} maxLength={5_000} required />
      </label>
      <label>
        {t("announcements.importance")}
        <select name="priority" defaultValue="normal">
          <option value="normal">{t("announcements.normal")}</option>
          <option value="urgent">{t("announcements.urgent")}</option>
        </select>
      </label>
      <div className={styles.submit}>
        <Button type="submit" disabled={pending}>
          {pending ? t("announcements.posting") : t("announcements.post")}
        </Button>
        <p
          role={message.severity === "error" ? "alert" : "status"}
          aria-live={message.severity === "error" ? "assertive" : "polite"}
        >
          {message.text}
        </p>
      </div>
    </form>
  );
};
