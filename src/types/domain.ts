export type UserRole = "admin" | "member";

export type AnnouncementPriority = "normal" | "urgent";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  approved: boolean;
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
  role: UserRole;
  expiresAt: Date;
  usedBy: string | null;
  usedAt: Date | null;
  createdAt: Date;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  authorId: string;
  authorName: string | null;
  createdAt: Date;
}

export interface ProgramItem {
  id: string;
  eventDate: string;
  title: string;
  ownerId: string | null;
  ownerName: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface ApprovedUserOption {
  id: string;
  name: string;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt: Date;
}
