"use client";

import { useActionState } from "react";
import { Button } from "../atoms/Button";
import { createAnnouncementAction } from "../../lib/program-actions";
import type { ProgramActionState } from "../../types/program";
import styles from "./AnnouncementForm.module.scss";

const initialState: ProgramActionState = { message: "" };

export const AnnouncementForm = () => {
  const [state, formAction, pending] = useActionState(
    createAnnouncementAction,
    initialState,
  );

  return (
    <form className={styles.form} action={formAction}>
      <label>
        Title
        <input name="title" type="text" maxLength={200} required />
      </label>
      <label>
        Announcement
        <textarea name="body" rows={4} maxLength={5_000} required />
      </label>
      <label>
        Priority
        <select name="priority" defaultValue="normal">
          <option value="normal">Normal</option>
          <option value="urgent">Urgent</option>
        </select>
      </label>
      <div className={styles.submit}>
        <Button type="submit" disabled={pending}>
          {pending ? "Posting..." : "Post announcement"}
        </Button>
        <p role="status" aria-live="polite">
          {state.message}
        </p>
      </div>
    </form>
  );
};
