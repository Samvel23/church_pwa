import type { AccountStatus, UserRole } from "../lib/permissions";

export type { AccountStatus, UserRole } from "../lib/permissions";

export type InviteRole = "admin" | "member";
export type AnnouncementPriority = "normal" | "urgent";

export interface PublicUser {
  id: string;
  displayName: string;
  role: UserRole;
}

export interface AdminUser extends PublicUser {
  email: string;
  status: AccountStatus;
  createdAt: Date;
}

export interface Session {
  id: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface Invite {
  id: string;
  role: InviteRole;
  expiresAt: Date;
  usedBy: string | null;
  usedAt: Date | null;
  revokedAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  authorId: string | null;
  authorDisplayName: string | null;
  createdAt: Date;
}

export interface ProgramItem {
  id: string;
  eventDate: string;
  title: string;
  ownerId: string | null;
  ownerDisplayName: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface ApprovedUserOption {
  id: string;
  displayName: string;
}

export interface AdminInvite extends Invite {
  creatorDisplayName: string | null;
  status: "active" | "used" | "expired" | "revoked";
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt: Date;
}
