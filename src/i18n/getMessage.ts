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

const actionMessages = new Map<string, MessageEntry>([
  ["Invalid credentials", { key: "feedback.invalidCredentials", severity: "error" }],
  [
    "Too many attempts. Please try again later.",
    { key: "feedback.rateLimited", severity: "error" },
  ],
  [
    "Invalid or expired invite code.",
    { key: "feedback.invalidInvite", severity: "error" },
  ],
  [
    "Check the registration details and try again.",
    { key: "feedback.invalidRegistration", severity: "error" },
  ],
  [
    "Registration could not be completed.",
    { key: "feedback.registrationFailed", severity: "error" },
  ],
  [
    "Choose a valid invite role and expiry.",
    { key: "feedback.invalidInviteOptions", severity: "error" },
  ],
  [
    "Invite created. Copy this code now.",
    { key: "feedback.inviteCreated", severity: "status" },
  ],
  [
    "Check the announcement details and try again.",
    { key: "feedback.invalidAnnouncement", severity: "error" },
  ],
  [
    "Announcement posted.",
    { key: "feedback.announcementPosted", severity: "status" },
  ],
  [
    "Announcement posted, but notifications could not be sent.",
    { key: "feedback.announcementPushFailed", severity: "status" },
  ],
  [
    "Announcement could not be deleted.",
    { key: "feedback.announcementDeleteFailed", severity: "error" },
  ],
  [
    "Announcement deleted.",
    { key: "feedback.announcementDeleted", severity: "status" },
  ],
  [
    "Check the schedule details and try again.",
    { key: "feedback.invalidSchedule", severity: "error" },
  ],
  [
    "Schedule item created.",
    { key: "feedback.scheduleCreated", severity: "status" },
  ],
  [
    "Schedule item updated.",
    { key: "feedback.scheduleUpdated", severity: "status" },
  ],
  [
    "Choose an approved team member.",
    { key: "feedback.invalidAssignee", severity: "error" },
  ],
  [
    "Schedule assignment updated.",
    { key: "feedback.assignmentUpdated", severity: "status" },
  ],
  [
    "Schedule item could not be deleted.",
    { key: "feedback.scheduleDeleteFailed", severity: "error" },
  ],
  [
    "Schedule item deleted.",
    { key: "feedback.scheduleDeleted", severity: "status" },
  ],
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
    console.error("Unmapped server action message.");
    return { text: t("feedback.unmapped"), severity: "error" };
  }

  return { text: t(entry.key), severity: entry.severity };
};
