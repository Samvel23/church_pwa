"use client";

import { useActionState, useState } from "react";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import { formatDate } from "../../../i18n/format";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import { getTextLocale } from "../../../i18n/textLocale";
import { revokeInviteAction } from "../../../lib/actions";
import { can, type PermissionActor } from "../../../lib/permissions";
import type { FormActionState } from "../../../types/auth";
import type { AdminInvite } from "../../../types/domain";
import { Badge } from "../../atoms/Badge";
import { Button } from "../../atoms/Button";
import styles from "./AdminInviteRow.module.scss";

interface AdminInviteRowProps {
  currentUser: PermissionActor;
  invite: AdminInvite;
}

const initialState: FormActionState = { message: "" };

export const AdminInviteRow = ({
  currentUser,
  invite,
}: AdminInviteRowProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [state, formAction, pending] = useActionState(
    revokeInviteAction,
    initialState,
  );
  const [confirming, setConfirming] = useState(false);
  const message = getLocalizedMessage(state.message, t);
  const canRevoke = can(currentUser, "revoke-invite", {
    id: invite.id,
    role: invite.role,
    createdBy: invite.createdBy,
  });
  const statusVariant =
    invite.status === "active"
      ? "success"
      : invite.status === "revoked"
        ? "danger"
        : "neutral";

  return (
    <li className={styles.row}>
      <div className={styles.details}>
        <strong>{t(`role.${invite.role}`)}</strong>
        <Badge variant={statusVariant}>{t(`admin.inviteStatus.${invite.status}`)}</Badge>
        <span>
          {t("admin.inviteExpires", {
            date: formatDate(new Date(invite.expiresAt), locale),
          })}
        </span>
        <span>{t("admin.inviteCreator")}</span>
        {invite.creatorDisplayName && (
          <span lang={getTextLocale(invite.creatorDisplayName, locale)}>
            {invite.creatorDisplayName}
          </span>
        )}
        {!invite.creatorDisplayName && (
          <span>{t("announcements.formerMember")}</span>
        )}
      </div>
      {canRevoke && invite.status === "active" && (
        confirming ? (
          <form action={formAction}>
            <input type="hidden" name="inviteId" value={invite.id} />
            <p>{t("admin.confirmRevokeInvite")}</p>
            <Button type="submit" variant="danger" disabled={pending}>
              {t("admin.confirmRevokeInviteButton")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirming(false)}
            >
              {t("common.cancel")}
            </Button>
            <p role={message.severity === "error" ? "alert" : "status"}>
              {message.text}
            </p>
          </form>
        ) : (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setConfirming(true)}
          >
            {t("admin.revokeInvite")}
          </Button>
        )
      )}
    </li>
  );
};
