"use client";

import { useActionState, useState } from "react";
import { Badge } from "../../atoms/Badge";
import { Button } from "../../atoms/Button";
import {
  deleteAnnouncementAction,
  updateAnnouncementAction,
} from "../../../lib/program-actions";
import type { Announcement } from "../../../types/domain";
import type { ProgramActionState } from "../../../types/program";
import { formatDate } from "../../../i18n/format";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import styles from "./AnnouncementCard.module.scss";

interface AnnouncementCardProps {
  announcement: Announcement;
  canManage: boolean;
}

const initialState: ProgramActionState = { message: "" };

export const AnnouncementCard = ({
  announcement,
  canManage,
}: AnnouncementCardProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [state, formAction, pending] = useActionState(
    deleteAnnouncementAction,
    initialState,
  );
  const [updateState, updateAction, updatePending] = useActionState(
    updateAnnouncementAction,
    initialState,
  );
  const date = new Date(announcement.createdAt);
  const message = getLocalizedMessage(state.message, t);
  const updateMessage = getLocalizedMessage(updateState.message, t);

  if (state.message === "OK_ANNOUNCEMENT_DELETED") {
    return (
      <p className={styles.feedback} role="status" aria-live="polite">
        {message.text}
      </p>
    );
  }

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <div>
          <h3 lang={getTextLocale(announcement.title, locale)}>
            {announcement.title}
          </h3>
          <p>
            {announcement.authorDisplayName ? (
              <span
                lang={getTextLocale(announcement.authorDisplayName, locale)}
              >
                {announcement.authorDisplayName}
              </span>
            ) : (
              t("announcements.formerMember")
            )}{" "}
            ·{" "}
            <time dateTime={date.toISOString()}>
              {formatDate(date, locale)}
            </time>
          </p>
        </div>
        <Badge variant={announcement.priority === "urgent" ? "danger" : "neutral"}>
          {announcement.priority === "urgent"
            ? t("announcements.urgent")
            : t("announcements.normal")}
        </Badge>
      </header>
      <p
        className={styles.body}
        lang={getTextLocale(announcement.body, locale)}
      >
        {announcement.body}
      </p>
      {canManage && (
        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setEditing((current) => !current)}
          >
            {editing ? t("common.cancel") : t("common.edit")}
          </Button>
          {confirmingDelete ? (
            <form action={formAction}>
              <input
                type="hidden"
                name="announcementId"
                value={announcement.id}
              />
              <span>{t("announcements.confirmDelete")}</span>
              <Button type="submit" variant="danger" disabled={pending}>
                {pending ? t("common.deleting") : t("common.confirmDelete")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirmingDelete(false)}
              >
                {t("common.cancel")}
              </Button>
              <p
                className={styles.feedback}
                role={message.severity === "error" ? "alert" : "status"}
                aria-live={
                  message.severity === "error" ? "assertive" : "polite"
                }
              >
                {message.text}
              </p>
            </form>
          ) : (
            <Button
              type="button"
              variant="danger"
              onClick={() => setConfirmingDelete(true)}
            >
              {t("common.delete")}
            </Button>
          )}
          {editing && (
            <form className={styles.editForm} action={updateAction}>
              <input
                type="hidden"
                name="announcementId"
                value={announcement.id}
              />
              <label>
                {t("announcements.titleLabel")}
                <input
                  type="text"
                  name="title"
                  maxLength={200}
                  defaultValue={announcement.title}
                  required
                />
              </label>
              <label>
                {t("announcements.messageLabel")}
                <textarea
                  name="body"
                  rows={4}
                  maxLength={5_000}
                  defaultValue={announcement.body}
                  required
                />
              </label>
              <label>
                {t("announcements.importance")}
                <select name="priority" defaultValue={announcement.priority}>
                  <option value="normal">{t("announcements.normal")}</option>
                  <option value="urgent">{t("announcements.urgent")}</option>
                </select>
              </label>
              <Button type="submit" disabled={updatePending}>
                {updatePending
                  ? t("announcements.saving")
                  : t("announcements.save")}
              </Button>
              <p
                className={styles.feedback}
                role={
                  updateMessage.severity === "error" ? "alert" : "status"
                }
                aria-live={
                  updateMessage.severity === "error" ? "assertive" : "polite"
                }
              >
                {updateMessage.text}
              </p>
            </form>
          )}
        </div>
      )}
    </article>
  );
};
