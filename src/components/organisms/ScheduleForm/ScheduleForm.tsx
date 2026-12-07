"use client";

import { useActionState } from "react";
import { Button } from "../../atoms/Button";
import {
  createProgramItemAction,
  updateProgramItemAction,
} from "../../../lib/program-actions";
import type { ApprovedUserOption, ProgramItem } from "../../../types/domain";
import type { ProgramActionState } from "../../../types/program";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import styles from "./ScheduleForm.module.scss";

interface ScheduleFormProps {
  users: ApprovedUserOption[];
  minDate: string;
  item?: ProgramItem;
}

const initialState: ProgramActionState = { message: "" };

export const ScheduleForm = ({
  users,
  minDate,
  item,
}: ScheduleFormProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [state, formAction, pending] = useActionState(
    item ? updateProgramItemAction : createProgramItemAction,
    initialState,
  );
  const isEditing = item !== undefined;
  const message = getLocalizedMessage(state.message, t);

  return (
    <form className={styles.form} action={formAction}>
      {item && <input type="hidden" name="itemId" value={item.id} />}
      <label>
        {t("schedule.date")}
        <input
          type="date"
          name="eventDate"
          min={minDate}
          defaultValue={item?.eventDate ?? minDate}
          required
        />
      </label>
      <label>
        {t("schedule.eventTitle")}
        <input
          type="text"
          name="title"
          maxLength={200}
          defaultValue={item?.title}
          required
        />
      </label>
      {!isEditing && (
        <label>
          {t("schedule.assignedTo")}
          <select name="ownerId" defaultValue="" required>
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
        </label>
      )}
      <label>
        {t("schedule.notesOptional")}
        <textarea
          name="notes"
          rows={3}
          maxLength={2_000}
          defaultValue={item?.notes ?? ""}
        />
      </label>
      <div className={styles.submit}>
        <Button type="submit" disabled={pending || (!isEditing && users.length === 0)}>
          {pending
            ? t("schedule.saving")
            : isEditing
              ? t("schedule.saveChanges")
              : t("schedule.add")}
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
