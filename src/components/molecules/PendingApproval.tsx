import { logoutAction } from "../../lib/actions";
import { Button } from "../atoms/Button";
import styles from "./PendingApproval.module.scss";

interface PendingApprovalProps {
  name: string;
}

export const PendingApproval = ({ name }: PendingApprovalProps) => (
  <section className={styles.pending} aria-labelledby="pending-heading">
    <p className={styles.eyebrow}>Account created</p>
    <h1 id="pending-heading">Your account is awaiting approval</h1>
    <p>
      {name}, an administrator needs to approve your account before you can
      access the team workspace.
    </p>
    <form action={logoutAction}>
      <Button type="submit" variant="secondary">
        Sign out
      </Button>
    </form>
  </section>
);
