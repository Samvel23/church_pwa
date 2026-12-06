"use client";

import { useActionState } from "react";
import { Badge } from "../atoms/Badge";
import { Button } from "../atoms/Button";
import { deleteAnnouncementAction } from "../../lib/program-actions";
import type { Announcement } from "../../types/domain";
import type { ProgramActionState } from "../../types/program";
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
  const [state, formAction, pending] = useActionState(
    deleteAnnouncementAction,
    initialState,
  );
  const date = new Date(announcement.createdAt);

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <div>
          <h3>{announcement.title}</h3>
          <p>
            {announcement.authorName ?? "Former team member"} ·{" "}
            <time dateTime={date.toISOString()}>
              {date.toLocaleDateString("en-US", { timeZone: "UTC" })}
            </time>
          </p>
        </div>
        <Badge variant={announcement.priority === "urgent" ? "danger" : "neutral"}>
          {announcement.priority}
        </Badge>
      </header>
      <p className={styles.body}>{announcement.body}</p>
      {canDelete && (
        <form action={formAction}>
          <input
            type="hidden"
            name="announcementId"
            value={announcement.id}
          />
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? "Deleting..." : "Delete"}
          </Button>
          <p className={styles.feedback} role="status" aria-live="polite">
            {state.message}
          </p>
        </form>
      )}
    </article>
  );
};
