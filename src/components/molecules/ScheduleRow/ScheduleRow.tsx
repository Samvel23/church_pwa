"use client";

import { useActionState, useState } from "react";
import { Button } from "../../atoms/Button";
import {
  assignProgramItemAction,
  deleteProgramItemAction,
} from "../../../lib/program-actions";
import type { ApprovedUserOption, ProgramItem } from "../../../types/domain";
import type { ProgramActionState } from "../../../types/program";
import { ScheduleForm } from "../../organisms/ScheduleForm";
import { formatDate } from "../../../i18n/format";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import styles from "./ScheduleRow.module.scss";

interface ScheduleRowProps {
  item: ProgramItem;
  users: ApprovedUserOption[];
  minDate: string;
  canManage: boolean;
}

const initialState: ProgramActionState = { message: "" };

export const ScheduleRow = ({
  item,
  users,
  minDate,
  canManage,
}: ScheduleRowProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [assignmentState, assignAction, assignmentPending] = useActionState(
    assignProgramItemAction,
    initialState,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteProgramItemAction,
    initialState,
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const eventDate = new Date(`${item.eventDate}T00:00:00Z`);
  const assignmentMessage = getLocalizedMessage(assignmentState.message, t);
  const deleteMessage = getLocalizedMessage(deleteState.message, t);

  if (deleteState.message === "OK_SCHEDULE_DELETED") {
    return (
      <p role="status" aria-live="polite">
        {deleteMessage.text}
      </p>
    );
  }

  return (
    <article className={styles.row}>
      <div className={styles.details}>
        <time dateTime={item.eventDate}>
          {formatDate(eventDate, locale, { dateStyle: "full" })}
        </time>
        <h3 lang={getTextLocale(item.title, locale)}>{item.title}</h3>
        {item.notes ? (
          <p lang={getTextLocale(item.notes, locale)}>{item.notes}</p>
        ) : (
          <p>{t("schedule.noNotes")}</p>
        )}
        <p className={styles.owner}>
          {item.ownerDisplayName ? (
            <>
              {t("schedule.ownerLine", { name: "" })}
              <span lang={getTextLocale(item.ownerDisplayName, locale)}>
                {item.ownerDisplayName}
              </span>
            </>
          ) : (
            t("schedule.noOwner")
          )}
        </p>
      </div>

      {canManage && (
      <div className={styles.controls}>
        <form className={styles.assignment} action={assignAction}>
          <input type="hidden" name="itemId" value={item.id} />
          <label htmlFor={`owner-${item.id}`}>{t("schedule.assignedTo")}</label>
          <select
            id={`owner-${item.id}`}
            name="ownerId"
            defaultValue={item.ownerId ?? ""}
            required
          >
            <option value="" disabled>
              {t("schedule.selectMember")}
            </option>
            {users.map((user) => (
              <option
                value={user.id}
                key={user.id}
                lang={getTextLocale(user.displayName, locale)}
              >
                {user.displayName}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" disabled={assignmentPending}>
            {assignmentPending ? t("schedule.assigning") : t("schedule.assign")}
          </Button>
          <p
            role={assignmentMessage.severity === "error" ? "alert" : "status"}
            aria-live={
              assignmentMessage.severity === "error" ? "assertive" : "polite"
            }
          >
            {assignmentMessage.text}
          </p>
        </form>

        <ScheduleForm
          item={item}
          users={users}
          minDate={minDate}
        />

        {confirmingDelete ? (
          <form action={deleteAction}>
            <input type="hidden" name="itemId" value={item.id} />
            <p>{t("schedule.confirmDelete")}</p>
            <Button type="submit" variant="danger" disabled={deletePending}>
              {deletePending ? t("schedule.deleting") : t("common.confirmDelete")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmingDelete(false)}
            >
              {t("common.cancel")}
            </Button>
            <p
              role={deleteMessage.severity === "error" ? "alert" : "status"}
              aria-live={deleteMessage.severity === "error" ? "assertive" : "polite"}
            >
              {deleteMessage.text}
            </p>
          </form>
        ) : (
          <Button
            type="button"
            variant="danger"
            onClick={() => setConfirmingDelete(true)}
          >
            {t("schedule.delete")}
          </Button>
        )}
      </div>
      )}
    </article>
  );
};
