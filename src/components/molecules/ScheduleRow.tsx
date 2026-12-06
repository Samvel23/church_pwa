"use client";

import { useActionState } from "react";
import { Button } from "../atoms/Button";
import {
  assignProgramItemAction,
  deleteProgramItemAction,
} from "../../lib/program-actions";
import type { ApprovedUserOption, ProgramItem } from "../../types/domain";
import type { ProgramActionState } from "../../types/program";
import { ScheduleForm } from "../organisms/ScheduleForm";
import styles from "./ScheduleRow.module.scss";

interface ScheduleRowProps {
  item: ProgramItem;
  users: ApprovedUserOption[];
  minDate: string;
}

const initialState: ProgramActionState = { message: "" };

export const ScheduleRow = ({
  item,
  users,
  minDate,
}: ScheduleRowProps) => {
  const [assignmentState, assignAction, assignmentPending] = useActionState(
    assignProgramItemAction,
    initialState,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteProgramItemAction,
    initialState,
  );
  const eventDate = new Date(`${item.eventDate}T00:00:00Z`);

  return (
    <article className={styles.row}>
      <div className={styles.details}>
        <time dateTime={item.eventDate}>
          {eventDate.toLocaleDateString("en-US", {
            dateStyle: "full",
            timeZone: "UTC",
          })}
        </time>
        <h3>{item.title}</h3>
        <p>{item.notes || "No additional notes."}</p>
        <p className={styles.owner}>
          Assigned to: {item.ownerName ?? "No approved owner"}
        </p>
      </div>

      <div className={styles.controls}>
        <form className={styles.assignment} action={assignAction}>
          <input type="hidden" name="itemId" value={item.id} />
          <label htmlFor={`owner-${item.id}`}>Assign to</label>
          <select
            id={`owner-${item.id}`}
            name="ownerId"
            defaultValue={item.ownerId ?? ""}
            required
          >
            <option value="" disabled>
              Select an approved member
            </option>
            {users.map((user) => (
              <option value={user.id} key={user.id}>
                {user.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" disabled={assignmentPending}>
            {assignmentPending ? "Saving..." : "Assign"}
          </Button>
          <p role="status" aria-live="polite">
            {assignmentState.message}
          </p>
        </form>

        <ScheduleForm
          item={item}
          users={users}
          minDate={minDate}
        />

        <form action={deleteAction}>
          <input type="hidden" name="itemId" value={item.id} />
          <Button
            type="submit"
            variant="secondary"
            disabled={deletePending}
          >
            {deletePending ? "Deleting..." : "Delete"}
          </Button>
          <p role="status" aria-live="polite">
            {deleteState.message}
          </p>
        </form>
      </div>
    </article>
  );
};
