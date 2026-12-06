"use client";

import { useActionState } from "react";
import { Button } from "../atoms/Button";
import {
  createProgramItemAction,
  updateProgramItemAction,
} from "../../lib/program-actions";
import type { ApprovedUserOption, ProgramItem } from "../../types/domain";
import type { ProgramActionState } from "../../types/program";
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
  const [state, formAction, pending] = useActionState(
    item ? updateProgramItemAction : createProgramItemAction,
    initialState,
  );
  const isEditing = item !== undefined;

  return (
    <form className={styles.form} action={formAction}>
      {item && <input type="hidden" name="itemId" value={item.id} />}
      <label>
        Event date
        <input
          type="date"
          name="eventDate"
          min={minDate}
          defaultValue={item?.eventDate ?? minDate}
          required
        />
      </label>
      <label>
        Title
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
          Owner
          <select name="ownerId" defaultValue="" required>
            <option value="" disabled>
              Select an approved member
            </option>
            {users.map((user) => (
              <option value={user.id} key={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Notes
        <textarea
          name="notes"
          rows={3}
          maxLength={2_000}
          defaultValue={item?.notes ?? ""}
        />
      </label>
      <div className={styles.submit}>
        <Button type="submit" disabled={pending || (!isEditing && users.length === 0)}>
          {pending ? "Saving..." : isEditing ? "Save changes" : "Add to schedule"}
        </Button>
        <p role="status" aria-live="polite">
          {state.message}
        </p>
      </div>
    </form>
  );
};
