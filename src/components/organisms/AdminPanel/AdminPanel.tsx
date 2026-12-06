"use client";

import { useActionState } from "react";
import { Button } from "../atoms/Button";
import {
  changeUserRoleAction,
  generateInviteAction,
  setUserApprovalAction,
} from "../../lib/actions";
import type { FormActionState } from "../../types/auth";
import type { PublicUser } from "../../types/domain";
import styles from "./AdminPanel.module.scss";

interface AdminPanelProps {
  currentUserId: string;
  users: PublicUser[];
}

const initialInviteState: FormActionState = { message: "" };

export const AdminPanel = ({
  currentUserId,
  users,
}: AdminPanelProps) => {
  const [inviteState, submitInvite, invitePending] = useActionState(
    generateInviteAction,
    initialInviteState,
  );

  return (
    <section className={styles.panel} aria-labelledby="admin-heading">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Administrator</p>
          <h2 id="admin-heading">Team access</h2>
        </div>
      </header>

      <section className={styles.invites} aria-labelledby="invite-heading">
        <h2 id="invite-heading">Create an invite</h2>
        <form className={styles.inviteForm} action={submitInvite}>
          <label>
            Role
            <select name="role" defaultValue="member">
              <option value="member">Member</option>
              <option value="admin">Administrator</option>
            </select>
          </label>
          <label>
            Expires
            <select name="expiresInHours" defaultValue="168">
              <option value="24">In 24 hours</option>
              <option value="168">In 7 days</option>
              <option value="720">In 30 days</option>
            </select>
          </label>
          <Button type="submit" disabled={invitePending}>
            {invitePending ? "Creating..." : "Create invite"}
          </Button>
        </form>
        <p className={styles.feedback} role="status" aria-live="polite">
          {inviteState.message}
        </p>
        {inviteState.inviteCode && (
          <p className={styles.inviteCode}>
            <code>{inviteState.inviteCode}</code>
          </p>
        )}
      </section>

      <section aria-labelledby="users-heading">
        <h2 id="users-heading">Members</h2>
        {users.length === 0 ? (
          <p>No accounts have registered yet.</p>
        ) : (
          <ul className={styles.users}>
            {users.map((user) => {
              const isCurrentAdmin = user.id === currentUserId;

              return (
                <li className={styles.user} key={user.id}>
                  <div className={styles.userInfo}>
                    <strong>
                      {user.name}
                      {isCurrentAdmin ? " (you)" : ""}
                    </strong>
                    <span>{user.email}</span>
                    <span>
                      {user.role === "admin" ? "Administrator" : "Member"} ·{" "}
                      {user.approved ? "Approved" : "Pending"}
                    </span>
                  </div>
                  <div className={styles.actions}>
                    {!isCurrentAdmin && (
                      <>
                        <form action={setUserApprovalAction}>
                          <input
                            type="hidden"
                            name="userId"
                            value={user.id}
                          />
                          <input
                            type="hidden"
                            name="approved"
                            value={user.approved ? "false" : "true"}
                          />
                          <Button type="submit" variant="secondary">
                            {user.approved ? "Revoke access" : "Approve"}
                          </Button>
                        </form>
                        <form
                          className={styles.roleForm}
                          action={changeUserRoleAction}
                        >
                          <input
                            type="hidden"
                            name="userId"
                            value={user.id}
                          />
                          <label className={styles.srOnly} htmlFor={`role-${user.id}`}>
                            Role for {user.name}
                          </label>
                          <select
                            id={`role-${user.id}`}
                            name="role"
                            defaultValue={user.role}
                          >
                            <option value="member">Member</option>
                            <option value="admin">Administrator</option>
                          </select>
                          <Button type="submit" variant="secondary">
                            Change role
                          </Button>
                        </form>
                      </>
                    )}
                    {isCurrentAdmin && (
                      <span className={styles.selfNote}>
                        Your administrator access cannot be revoked here.
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
};
