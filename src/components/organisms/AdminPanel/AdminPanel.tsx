"use client";

import { useActionState } from "react";
import { Button } from "../../atoms/Button";
import {
  changeUserRoleAction,
  generateInviteAction,
  setUserApprovalAction,
} from "../../../lib/actions";
import type { FormActionState } from "../../../types/auth";
import type { PublicUser } from "../../../types/domain";
import { formatCount } from "../../../i18n/format";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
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
  const { locale } = useLocale();
  const t = useT();
  const [inviteState, submitInvite, invitePending] = useActionState(
    generateInviteAction,
    initialInviteState,
  );
  const inviteMessage = getLocalizedMessage(inviteState.message, t);

  return (
    <section className={styles.panel} aria-labelledby="admin-heading">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t("admin.eyebrow")}</p>
          <h2 id="admin-heading">{t("admin.title")}</h2>
        </div>
      </header>

      <section className={styles.invites} aria-labelledby="invite-heading">
        <h2 id="invite-heading">{t("admin.createInvite")}</h2>
        <form className={styles.inviteForm} action={submitInvite}>
          <label>
            {t("admin.role")}
            <select name="role" defaultValue="member">
              <option value="member">{t("admin.member")}</option>
              <option value="admin">{t("admin.administrator")}</option>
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
          aria-live={inviteMessage.severity === "error" ? "assertive" : "polite"}
        >
          {inviteMessage.text}
        </p>
        {inviteState.inviteCode && (
          <p className={styles.inviteCode}>
            <code>{inviteState.inviteCode}</code>
          </p>
        )}
      </section>

      <section aria-labelledby="users-heading">
        <h2 id="users-heading">
          {formatCount(users.length, locale, {
            one: t("admin.memberCount.one"),
            other: t("admin.memberCount.other"),
          })}
        </h2>
        {users.length === 0 ? (
          <p>{t("admin.noMembers")}</p>
        ) : (
          <ul className={styles.users}>
            {users.map((user) => {
              const isCurrentAdmin = user.id === currentUserId;

              return (
                <li className={styles.user} key={user.id}>
                  <div className={styles.userInfo}>
                    <strong>
                      <span lang={getTextLocale(user.name, locale)}>
                        {user.name}
                      </span>
                      {isCurrentAdmin ? ` ${t("admin.you")}` : ""}
                    </strong>
                    <span lang="en">{user.email}</span>
                    <span>
                      {user.role === "admin"
                        ? t("admin.administrator")
                        : t("admin.member")}{" "}
                      ·{" "}
                      {user.approved
                        ? t("admin.approved")
                        : t("admin.pending")}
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
                            {user.approved
                              ? t("admin.revoke")
                              : t("admin.approve")}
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
                          <label
                            className={styles.srOnly}
                            htmlFor={`role-${user.id}`}
                          >
                            {t("admin.roleFor", { name: user.name })}
                          </label>
                          <select
                            id={`role-${user.id}`}
                            name="role"
                            defaultValue={user.role}
                          >
                            <option value="member">{t("admin.member")}</option>
                            <option value="admin">
                              {t("admin.administrator")}
                            </option>
                          </select>
                          <Button type="submit" variant="secondary">
                            {t("admin.changeRole")}
                          </Button>
                        </form>
                      </>
                    )}
                    {isCurrentAdmin && (
                      <span className={styles.selfNote}>
                        {t("admin.selfNote")}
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
