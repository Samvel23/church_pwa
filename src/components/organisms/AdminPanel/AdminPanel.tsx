"use client";

import { useActionState } from "react";
import { formatCount } from "../../../i18n/format";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import { generateInviteAction } from "../../../lib/actions";
import { can, type PermissionActor } from "../../../lib/permissions";
import type { FormActionState } from "../../../types/auth";
import type { AdminInvite, AdminUser } from "../../../types/domain";
import { Button } from "../../atoms/Button";
import { AdminInviteRow } from "../../molecules/AdminInviteRow";
import { AdminUserRow } from "../../molecules/AdminUserRow";
import styles from "./AdminPanel.module.scss";

interface AdminPanelProps {
  currentUser: PermissionActor;
  users: AdminUser[];
  invites: AdminInvite[];
}

const initialInviteState: FormActionState = { message: "" };

export const AdminPanel = ({
  currentUser,
  users,
  invites,
}: AdminPanelProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [inviteState, submitInvite, invitePending] = useActionState(
    generateInviteAction,
    initialInviteState,
  );
  const inviteMessage = getLocalizedMessage(inviteState.message, t);
  const canCreateInvite = can(currentUser, "create-member-invite");
  const canCreateAdminInvite = can(currentUser, "create-admin-invite");

  return (
    <section className={styles.panel} aria-labelledby="admin-heading">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t("admin.eyebrow")}</p>
          <h2 id="admin-heading">{t("admin.title")}</h2>
        </div>
      </header>

      {canCreateInvite && (
        <section className={styles.invites} aria-labelledby="invite-heading">
          <h3 id="invite-heading">{t("admin.createInvite")}</h3>
          <form className={styles.inviteForm} action={submitInvite}>
            <label>
              {t("admin.role")}
              <select name="role" defaultValue="member">
                <option value="member">{t("role.member")}</option>
                {canCreateAdminInvite && (
                  <option value="admin">{t("role.admin")}</option>
                )}
              </select>
            </label>
            <label>
              {t("admin.expires")}
              <select name="expiresInHours" defaultValue="168">
                <option value="24">{t("admin.in24Hours")}</option>
                <option value="168">{t("admin.in7Days")}</option>
                <option value="720">{t("admin.in30Days")}</option>
              </select>
            </label>
            <Button type="submit" disabled={invitePending}>
              {invitePending
                ? t("admin.creatingInvite")
                : t("admin.createInvite")}
            </Button>
          </form>
          <p
            className={styles.feedback}
            role={inviteMessage.severity === "error" ? "alert" : "status"}
            aria-live={
              inviteMessage.severity === "error" ? "assertive" : "polite"
            }
          >
            {inviteMessage.text}
          </p>
          {inviteState.inviteCode && (
            <p className={styles.inviteCode}>
              <code>{inviteState.inviteCode}</code>
            </p>
          )}

          <h3>{t("admin.inviteListTitle")}</h3>
          {invites.length === 0 ? (
            <p>{t("admin.noInvites")}</p>
          ) : (
            <ul className={styles.inviteList}>
              {invites.map((invite) => (
                <AdminInviteRow
                  key={invite.id}
                  currentUser={currentUser}
                  invite={invite}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="users-heading">
        <h3 id="users-heading">
          {formatCount(users.length, locale, {
            one: t("admin.memberCount.one"),
            other: t("admin.memberCount.other"),
          })}
        </h3>
        {users.length === 0 ? (
          <p>{t("admin.noMembers")}</p>
        ) : (
          <ul className={styles.users}>
            {users.map((user) => (
              <AdminUserRow
                key={user.id}
                currentUser={currentUser}
                user={user}
              />
            ))}
          </ul>
        )}
      </section>
    </section>
  );
};
