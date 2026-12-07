"use client";

import { useActionState } from "react";
import { Badge } from "../../atoms/Badge";
import { Button } from "../../atoms/Button";
import { deleteAnnouncementAction } from "../../../lib/program-actions";
import type { Announcement } from "../../../types/domain";
import type { ProgramActionState } from "../../../types/program";
import { formatDate } from "../../../i18n/format";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import styles from "./AnnouncementCard.module.scss";

interface AnnouncementCardProps {
  announcement: Announcement;
  canDelete: boolean;
}

const initialState: ProgramActionState = { message: "" };

export const AnnouncementCard = ({
  announcement,
  canDelete,
}: AnnouncementCardProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [state, formAction, pending] = useActionState(
    deleteAnnouncementAction,
    initialState,
  );
  const date = new Date(announcement.createdAt);
  const message = getLocalizedMessage(state.message, t);

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <div>
          <h3 lang={getTextLocale(announcement.title, locale)}>
            {announcement.title}
          </h3>
          <p>
            {announcement.authorName ? (
              <span lang={getTextLocale(announcement.authorName, locale)}>
                {announcement.authorName}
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
      {canDelete && (
        <form action={formAction}>
          <input
            type="hidden"
            name="announcementId"
            value={announcement.id}
          />
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? t("common.deleting") : t("common.delete")}
          </Button>
          <p
            className={styles.feedback}
            role={message.severity === "error" ? "alert" : "status"}
            aria-live={message.severity === "error" ? "assertive" : "polite"}
          >
            {message.text}
          </p>
        </form>
      )}
    </article>
  );
};
