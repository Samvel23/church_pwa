import type { MessageKey } from "./en";
import type { Translator } from "./translate";

type MessageSeverity = "error" | "status";

interface MessageEntry {
  key: MessageKey;
  severity: MessageSeverity;
}

export interface LocalizedMessage {
  text: string;
  severity: MessageSeverity;
}

const error = (key: MessageKey): MessageEntry => ({ key, severity: "error" });
const status = (key: MessageKey): MessageEntry => ({ key, severity: "status" });

const actionMessages = new Map<string, MessageEntry>([
  ["ERR_INVALID_CREDENTIALS", error("feedback.invalidCredentials")],
  ["ERR_RATE_LIMITED", error("feedback.rateLimited")],
  ["ERR_INVALID_INVITE", error("feedback.invalidInvite")],
  ["ERR_INVALID_REGISTRATION", error("feedback.invalidRegistration")],
  ["ERR_REGISTRATION_FAILED", error("feedback.registrationFailed")],
  ["ERR_INVALID_INVITE_OPTIONS", error("feedback.invalidInviteOptions")],
  ["ERR_PERMISSION_DENIED", error("feedback.permissionDenied")],
  ["ERR_INVALID_INPUT", error("feedback.invalidInput")],
  ["ERR_RECORD_NOT_FOUND", error("feedback.recordNotFound")],
  ["ERR_LAST_SUPERADMIN", error("feedback.lastSuperadmin")],
  ["ERR_NO_CHANGE", status("feedback.noChange")],
  ["OK_INVITE_CREATED", status("feedback.inviteCreated")],
  ["OK_INVITE_REVOKED", status("feedback.inviteRevoked")],
  ["OK_USER_APPROVED", status("feedback.userApproved")],
  ["OK_USER_REJECTED", status("feedback.userRejected")],
  ["OK_NAME_UPDATED", status("feedback.nameUpdated")],
  ["OK_ROLE_UPDATED", status("feedback.roleUpdated")],
  ["OK_USER_DISABLED", status("feedback.userDisabled")],
  ["OK_USER_ENABLED", status("feedback.userEnabled")],
  ["OK_USER_REMOVED", status("feedback.userRemoved")],
  ["ERR_INVALID_ANNOUNCEMENT", error("feedback.invalidAnnouncement")],
  ["OK_ANNOUNCEMENT_POSTED", status("feedback.announcementPosted")],
  [
    "OK_ANNOUNCEMENT_PUSH_FAILED",
    status("feedback.announcementPushFailed"),
  ],
  [
    "ERR_ANNOUNCEMENT_UPDATE_FAILED",
    error("feedback.invalidAnnouncementUpdate"),
  ],
  ["OK_ANNOUNCEMENT_UPDATED", status("feedback.announcementUpdated")],
  [
    "ERR_DEVELOPER_INVALID_INPUT",
    error("feedback.developerInvalidInput"),
  ],
  [
    "OK_DEVELOPER_USER_SESSIONS_REVOKED",
    status("feedback.developerUserSessionsRevoked"),
  ],
  [
    "OK_DEVELOPER_OTHER_SESSIONS_REVOKED",
    status("feedback.developerOtherSessionsRevoked"),
  ],
  [
    "ERR_DEVELOPER_NO_PUSH_SUBSCRIPTIONS",
    error("feedback.developerNoPushSubscriptions"),
  ],
  [
    "OK_DEVELOPER_TEST_PUSH_SENT",
    status("feedback.developerTestPushSent"),
  ],
  ["ERR_DEVELOPER_PUSH_FAILED", error("feedback.developerPushFailed")],
  [
    "OK_DEVELOPER_DEAD_PUSH_PRUNED",
    status("feedback.developerDeadPushPruned"),
  ],
  [
    "OK_DEVELOPER_SESSIONS_PURGED",
    status("feedback.developerSessionsPurged"),
  ],
  [
    "OK_DEVELOPER_INVITES_PURGED",
    status("feedback.developerInvitesPurged"),
  ],
  [
    "ERR_ANNOUNCEMENT_DELETE_FAILED",
    error("feedback.announcementDeleteFailed"),
  ],
  ["OK_ANNOUNCEMENT_DELETED", status("feedback.announcementDeleted")],
  ["ERR_INVALID_SCHEDULE", error("feedback.invalidSchedule")],
  ["OK_SCHEDULE_CREATED", status("feedback.scheduleCreated")],
  ["OK_SCHEDULE_UPDATED", status("feedback.scheduleUpdated")],
  ["ERR_INVALID_ASSIGNEE", error("feedback.invalidAssignee")],
  ["OK_ASSIGNMENT_UPDATED", status("feedback.assignmentUpdated")],
  [
    "ERR_SCHEDULE_DELETE_FAILED",
    error("feedback.scheduleDeleteFailed"),
  ],
  ["OK_SCHEDULE_DELETED", status("feedback.scheduleDeleted")],
]);

export const getLocalizedMessage = (
  message: string,
  t: Translator,
): LocalizedMessage => {
  if (!message) {
    return { text: "", severity: "status" };
  }

  const entry = actionMessages.get(message);
  if (!entry) {
    console.error("Unmapped server action code.");
    return { text: t("feedback.unmapped"), severity: "error" };
  }

  return { text: t(entry.key), severity: entry.severity };
};
