"use client";

import { useActionState, useState } from "react";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { getTextLocale } from "../../../i18n/textLocale";
import {
  changeUserRoleAction,
  editUserNameAction,
  removeUserAction,
  setUserApprovalAction,
  setUserDisabledAction,
} from "../../../lib/actions";
import { can, type PermissionActor } from "../../../lib/permissions";
import type { FormActionState } from "../../../types/auth";
import type { AdminUser, UserRole } from "../../../types/domain";
import { Badge } from "../../atoms/Badge";
import { Button } from "../../atoms/Button";
import styles from "./AdminUserRow.module.scss";

interface AdminUserRowProps {
  currentUser: PermissionActor;
  user: AdminUser;
}

const initialState: FormActionState = { message: "" };

const roleLabel = (role: UserRole, t: ReturnType<typeof useT>): string => {
  if (role === "superadmin") {
    return t("role.superadmin");
  }
  return role === "admin" ? t("role.admin") : t("role.member");
};

const statusLabel = (
  status: AdminUser["status"],
  t: ReturnType<typeof useT>,
): string => t(`admin.status.${status}`);

export const AdminUserRow = ({
  currentUser,
  user,
}: AdminUserRowProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [approvalState, approvalAction, approvalPending] = useActionState(
    setUserApprovalAction,
    initialState,
  );
  const [nameState, nameAction, namePending] = useActionState(
    editUserNameAction,
    initialState,
  );
  const [roleState, roleAction, rolePending] = useActionState(
    changeUserRoleAction,
    initialState,
  );
  const [disabledState, disabledAction, disabledPending] = useActionState(
    setUserDisabledAction,
    initialState,
  );
  const [removeState, removeAction, removePending] = useActionState(
    removeUserAction,
    initialState,
  );
  const [confirmation, setConfirmation] = useState<
    "reject" | "disable" | "remove" | null
  >(null);
  const target = { id: user.id, role: user.role, status: user.status };
  const canEditName =
    currentUser.id !== user.id && can(currentUser, "edit-user-name", target);
  const canReview = can(currentUser, "review-pending-user", target);
  const canChangeRole = can(currentUser, "change-user-role", target);
  const canDisable = can(currentUser, "disable-user", target);
  const canEnable = can(currentUser, "enable-user", target);
  const canRemove = can(currentUser, "remove-user", target);
  const statusVariant =
    user.status === "approved"
      ? "success"
      : user.status === "disabled"
        ? "danger"
        : "warning";
  const approvalMessage = getLocalizedMessage(approvalState.message, t);
  const nameMessage = getLocalizedMessage(nameState.message, t);
  const roleMessage = getLocalizedMessage(roleState.message, t);
  const disabledMessage = getLocalizedMessage(disabledState.message, t);
  const removeMessage = getLocalizedMessage(removeState.message, t);

  if (approvalState.message === "OK_USER_REJECTED") {
    return (
      <li className={styles.row} role="status" aria-live="polite">
        {approvalMessage.text}
      </li>
    );
  }
  if (removeState.message === "OK_USER_REMOVED") {
    return (
      <li className={styles.row} role="status" aria-live="polite">
        {removeMessage.text}
      </li>
    );
  }

  return (
    <li className={styles.row}>
      <div className={styles.identity}>
        <strong lang={getTextLocale(user.displayName, locale)}>
          {user.displayName}
          {currentUser.id === user.id ? ` ${t("admin.you")}` : ""}
        </strong>
        <span className={styles.email}>{user.email}</span>
        <div className={styles.badges}>
          <Badge>{roleLabel(user.role, t)}</Badge>
          <Badge variant={statusVariant}>{statusLabel(user.status, t)}</Badge>
        </div>
      </div>

      <div className={styles.actions}>
        {canReview && (
          <>
            <form action={approvalAction}>
              <input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="approved" value="true" />
              <Button type="submit" disabled={approvalPending}>
                {t("admin.approve")}
              </Button>
            </form>
            {confirmation === "reject" ? (
              <form action={approvalAction}>
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="approved" value="false" />
                <p>{t("admin.confirmReject", { name: user.displayName })}</p>
                <Button type="submit" variant="danger" disabled={approvalPending}>
                  {t("admin.confirmRejectButton")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setConfirmation(null)}
                >
                  {t("common.cancel")}
                </Button>
              </form>
            ) : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirmation("reject")}
              >
                {t("admin.reject")}
              </Button>
            )}
            <p role={approvalMessage.severity === "error" ? "alert" : "status"}>
              {approvalMessage.text}
            </p>
          </>
        )}

        {canEditName && (
          <form className={styles.form} action={nameAction}>
            <input type="hidden" name="userId" value={user.id} />
            <label htmlFor={`display-name-${user.id}`}>{t("admin.editName")}</label>
            <input
              id={`display-name-${user.id}`}
              name="displayName"
              type="text"
              autoComplete="off"
              maxLength={60}
              defaultValue={user.displayName}
              required
            />
            <Button type="submit" variant="secondary" disabled={namePending}>
              {t("admin.saveName")}
            </Button>
            <p role={nameMessage.severity === "error" ? "alert" : "status"}>
              {nameMessage.text}
            </p>
          </form>
        )}

        {canChangeRole && (
          <form className={styles.form} action={roleAction}>
            <input type="hidden" name="userId" value={user.id} />
            <label htmlFor={`role-${user.id}`}>
              {t("admin.roleFor", { name: user.displayName })}
            </label>
            <select
              id={`role-${user.id}`}
              name="role"
              defaultValue={user.role === "admin" ? "member" : "admin"}
            >
              {user.role !== "member" && (
                <option value="member">{t("role.member")}</option>
              )}
              {user.role !== "admin" && (
                <option value="admin">{t("role.admin")}</option>
              )}
            </select>
            <Button type="submit" variant="secondary" disabled={rolePending}>
              {t("admin.changeRole")}
            </Button>
            <p role={roleMessage.severity === "error" ? "alert" : "status"}>
              {roleMessage.text}
            </p>
          </form>
        )}

        {(canDisable || canEnable) && (
          <>
            {confirmation === "disable" ? (
              <form action={disabledAction}>
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="disabled" value="true" />
                <p>{t("admin.confirmDisable", { name: user.displayName })}</p>
                <Button type="submit" variant="danger" disabled={disabledPending}>
                  {t("admin.confirmDisableButton")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setConfirmation(null)}
                >
                  {t("common.cancel")}
                </Button>
              </form>
            ) : canDisable && user.status !== "disabled" ? (
              <Button
                type="button"
                variant="danger"
                onClick={() => setConfirmation("disable")}
              >
                {t("admin.disable")}
              </Button>
            ) : null}
            {canEnable && user.status === "disabled" && (
              <form action={disabledAction}>
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="disabled" value="false" />
                <Button type="submit" variant="secondary" disabled={disabledPending}>
                  {t("admin.enable")}
                </Button>
              </form>
            )}
            <p role={disabledMessage.severity === "error" ? "alert" : "status"}>
              {disabledMessage.text}
            </p>
          </>
        )}

        {canRemove && (
          <>
            {confirmation === "remove" ? (
              <form action={removeAction}>
                <input type="hidden" name="userId" value={user.id} />
                <p>{t("admin.confirmRemove", { name: user.displayName })}</p>
                <Button type="submit" variant="danger" disabled={removePending}>
                  {t("admin.confirmRemoveButton")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setConfirmation(null)}
                >
                  {t("common.cancel")}
                </Button>
              </form>
            ) : (
              <Button
                type="button"
                variant="danger"
                onClick={() => setConfirmation("remove")}
              >
                {t("admin.remove")}
              </Button>
            )}
            <p role={removeMessage.severity === "error" ? "alert" : "status"}>
              {removeMessage.text}
            </p>
          </>
        )}
      </div>
    </li>
  );
};
