import "server-only";

import type { QueryResultRow } from "pg";
import { z } from "zod";
import { query, withTransaction } from "../db/pool";
import type {
  AdminInvite,
  AdminUser,
  Announcement,
  ApprovedUserOption,
  ProgramItem,
} from "../types/domain";
import { writeAuditEntry } from "./audit";
import { requireAdmin, requireApprovedUser } from "./auth";
import { can } from "./permissions";

const announcementInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    body: z.string().trim().min(1).max(5_000),
    priority: z.enum(["normal", "urgent"]),
  })
  .strict();

const updateAnnouncementSchema = announcementInputSchema.extend({
  announcementId: z.string().uuid(),
});

const eventDateSchema = z.iso.date().refine(
  (date) => date >= new Date().toISOString().slice(0, 10),
);

const createProgramItemSchema = z
  .object({
    eventDate: eventDateSchema,
    title: z.string().trim().min(1).max(200),
    ownerId: z.string().uuid(),
    notes: z.string().trim().max(2_000).transform((notes) => notes || null),
  })
  .strict();

const updateProgramItemSchema = z
  .object({
    itemId: z.string().uuid(),
    eventDate: eventDateSchema,
    title: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(2_000).transform((notes) => notes || null),
  })
  .strict();

const assignmentSchema = z
  .object({
    itemId: z.string().uuid(),
    ownerId: z.string().uuid(),
  })
  .strict();

const itemIdSchema = z.string().uuid();

type AnnouncementRow = Announcement & QueryResultRow;
type ProgramItemRow = ProgramItem & QueryResultRow;
type ApprovedUserRow = ApprovedUserOption & QueryResultRow;
type AdminUserRow = AdminUser & QueryResultRow;
type AdminInviteRow = AdminInvite & QueryResultRow;

const requireAnnouncementManager = async () => {
  const actor = await requireApprovedUser();
  if (!can(actor, "manage-announcements")) {
    return null;
  }
  await requireAdmin();
  return actor;
};

const requireScheduleManager = async () => {
  const actor = await requireApprovedUser();
  if (!can(actor, "manage-schedule")) {
    return null;
  }
  await requireAdmin();
  return actor;
};

export const listAnnouncements = async (): Promise<Announcement[]> => {
  const actor = await requireApprovedUser();
  if (!can(actor, "view-team-data")) {
    return [];
  }

  const result = await query<AnnouncementRow>(
    `SELECT announcements.id, announcements.title, announcements.body,
            announcements.priority, announcements.author_id AS "authorId",
            authors.display_name AS "authorDisplayName",
            announcements.created_at AS "createdAt"
     FROM announcements
     LEFT JOIN users AS authors
       ON authors.id = announcements.author_id
      AND authors.approved = TRUE AND authors.disabled = FALSE
     ORDER BY announcements.created_at DESC
     LIMIT 100`,
    [],
  );

  return result.rows;
};

export const createAnnouncement = async (input: unknown): Promise<boolean> => {
  const actor = await requireAnnouncementManager();
  if (!actor) {
    return false;
  }
  const parsed = announcementInputSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  return withTransaction(async (client) => {
    const result = await client.query<{ id: string } & QueryResultRow>(
      `INSERT INTO announcements (title, body, priority, author_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [parsed.data.title, parsed.data.body, parsed.data.priority, actor.id],
    );
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "announcement.created",
      targetId: result.rows[0].id,
      targetName: parsed.data.title,
      metadata: { priority: parsed.data.priority },
    });
    return true;
  });
};

export const updateAnnouncement = async (input: unknown): Promise<boolean> => {
  const actor = await requireAnnouncementManager();
  if (!actor) {
    return false;
  }
  const parsed = updateAnnouncementSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  return withTransaction(async (client) => {
    const locked = await client.query<
      { priority: "normal" | "urgent" } & QueryResultRow
    >(
      `SELECT priority
       FROM announcements
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.announcementId],
    );
    const previous = locked.rows[0];
    if (!previous) {
      return false;
    }

    await client.query(
      `UPDATE announcements
       SET title = $2, body = $3, priority = $4
       WHERE id = $1`,
      [
        parsed.data.announcementId,
        parsed.data.title,
        parsed.data.body,
        parsed.data.priority,
      ],
    );
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "announcement.updated",
      targetId: parsed.data.announcementId,
      targetName: parsed.data.title,
      metadata: {
        previousPriority: previous.priority,
        priority: parsed.data.priority,
      },
    });
    return true;
  });
};

export const deleteAnnouncement = async (input: unknown): Promise<boolean> => {
  const actor = await requireAnnouncementManager();
  if (!actor) {
    return false;
  }
  const parsed = itemIdSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  return withTransaction(async (client) => {
    const deleted = await client.query<{ title: string } & QueryResultRow>(
      `DELETE FROM announcements
       WHERE id = $1
       RETURNING title`,
      [parsed.data],
    );
    const announcement = deleted.rows[0];
    if (!announcement) {
      return false;
    }
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "announcement.deleted",
      targetId: parsed.data,
      targetName: announcement.title,
    });
    return true;
  });
};

export const listProgramItems = async (): Promise<ProgramItem[]> => {
  const actor = await requireApprovedUser();
  if (!can(actor, "view-team-data")) {
    return [];
  }

  const result = await query<ProgramItemRow>(
    `SELECT items.id, items.event_date::text AS "eventDate", items.title,
            CASE WHEN owners.id IS NULL THEN NULL ELSE items.owner_id END AS "ownerId",
            owners.display_name AS "ownerDisplayName", items.notes,
            items.created_at AS "createdAt"
     FROM program_items AS items
     LEFT JOIN users AS owners
       ON owners.id = items.owner_id
      AND owners.approved = TRUE AND owners.disabled = FALSE
     WHERE items.event_date >= CURRENT_DATE
     ORDER BY items.event_date, items.created_at
     LIMIT 200`,
    [],
  );

  return result.rows;
};

export const listApprovedUsers = async (): Promise<ApprovedUserOption[]> => {
  const actor = await requireApprovedUser();
  if (!can(actor, "view-team-data")) {
    return [];
  }

  const result = await query<ApprovedUserRow>(
    `SELECT id, display_name AS "displayName"
     FROM users
     WHERE approved = TRUE AND disabled = FALSE
     ORDER BY display_name`,
    [],
  );

  return result.rows;
};

export const listUsersForAdmin = async (): Promise<AdminUser[]> => {
  const actor = await requireApprovedUser();
  if (!can(actor, "view-users")) {
    return [];
  }
  await requireAdmin();

  const result = await query<AdminUserRow>(
    `SELECT id, display_name AS "displayName", email, role,
            CASE
              WHEN disabled THEN 'disabled'
              WHEN approved THEN 'approved'
              ELSE 'pending'
            END AS status,
            created_at AS "createdAt"
     FROM users
     ORDER BY created_at DESC
     LIMIT 200`,
    [],
  );

  return result.rows;
};

export const listInvitesForAdmin = async (): Promise<AdminInvite[]> => {
  const actor = await requireApprovedUser();
  if (!can(actor, "create-member-invite")) {
    return [];
  }
  await requireAdmin();

  const result = await query<AdminInviteRow>(
    `SELECT invites.id, invites.role, invites.expires_at AS "expiresAt",
            invites.used_by AS "usedBy", invites.used_at AS "usedAt",
            invites.revoked_at AS "revokedAt",
            invites.created_by AS "createdBy",
            invites.created_at AS "createdAt",
            creator.display_name AS "creatorDisplayName",
            CASE
              WHEN invites.revoked_at IS NOT NULL THEN 'revoked'
              WHEN invites.used_at IS NOT NULL THEN 'used'
              WHEN invites.expires_at <= now() THEN 'expired'
              ELSE 'active'
            END AS status
     FROM invites
     LEFT JOIN users AS creator ON creator.id = invites.created_by
     WHERE $1::boolean OR invites.created_by = $2
     ORDER BY invites.created_at DESC
     LIMIT 200`,
    [can(actor, "create-admin-invite"), actor.id],
  );

  return result.rows;
};

export const createProgramItem = async (input: unknown): Promise<boolean> => {
  const actor = await requireScheduleManager();
  if (!actor) {
    return false;
  }
  const parsed = createProgramItemSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  return withTransaction(async (client) => {
    const owner = await client.query<{ displayName: string } & QueryResultRow>(
      `SELECT display_name AS "displayName"
       FROM users
       WHERE id = $1 AND approved = TRUE AND disabled = FALSE
       FOR SHARE`,
      [parsed.data.ownerId],
    );
    const assignedUser = owner.rows[0];
    if (!assignedUser) {
      return false;
    }

    const result = await client.query<{ id: string } & QueryResultRow>(
      `INSERT INTO program_items (event_date, title, owner_id, notes)
       VALUES ($1::date, $2, $3, $4)
       RETURNING id`,
      [
        parsed.data.eventDate,
        parsed.data.title,
        parsed.data.ownerId,
        parsed.data.notes,
      ],
    );
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "schedule.created",
      targetId: result.rows[0].id,
      targetName: parsed.data.title,
      metadata: {
        eventDate: parsed.data.eventDate,
        ownerDisplayName: assignedUser.displayName,
      },
    });
    return true;
  });
};

export const updateProgramItem = async (input: unknown): Promise<boolean> => {
  const actor = await requireScheduleManager();
  if (!actor) {
    return false;
  }
  const parsed = updateProgramItemSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  return withTransaction(async (client) => {
    const locked = await client.query<
      { eventDate: string } & QueryResultRow
    >(
      `SELECT event_date::text AS "eventDate"
       FROM program_items
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.itemId],
    );
    const previous = locked.rows[0];
    if (!previous) {
      return false;
    }

    await client.query(
      `UPDATE program_items
       SET event_date = $2::date, title = $3, notes = $4
       WHERE id = $1`,
      [
        parsed.data.itemId,
        parsed.data.eventDate,
        parsed.data.title,
        parsed.data.notes,
      ],
    );
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "schedule.updated",
      targetId: parsed.data.itemId,
      targetName: parsed.data.title,
      metadata: {
        previousEventDate: previous.eventDate,
        eventDate: parsed.data.eventDate,
      },
    });
    return true;
  });
};

export const assignProgramItem = async (input: unknown): Promise<boolean> => {
  const actor = await requireScheduleManager();
  if (!actor) {
    return false;
  }
  const parsed = assignmentSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  return withTransaction(async (client) => {
    const item = await client.query<
      { title: string; ownerDisplayName: string | null } & QueryResultRow
    >(
      `SELECT items.title, owners.display_name AS "ownerDisplayName"
       FROM program_items AS items
       LEFT JOIN users AS owners ON owners.id = items.owner_id
       WHERE items.id = $1
       FOR UPDATE OF items`,
      [parsed.data.itemId],
    );
    const currentItem = item.rows[0];
    const owner = await client.query<{ displayName: string } & QueryResultRow>(
      `SELECT display_name AS "displayName"
       FROM users
       WHERE id = $1 AND approved = TRUE AND disabled = FALSE
       FOR SHARE`,
      [parsed.data.ownerId],
    );
    const assignedUser = owner.rows[0];
    if (!currentItem || !assignedUser) {
      return false;
    }

    await client.query("UPDATE program_items SET owner_id = $2 WHERE id = $1", [
      parsed.data.itemId,
      parsed.data.ownerId,
    ]);
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "schedule.updated",
      targetId: parsed.data.itemId,
      targetName: currentItem.title,
      metadata: {
        previousOwnerDisplayName: currentItem.ownerDisplayName,
        ownerDisplayName: assignedUser.displayName,
      },
    });
    return true;
  });
};

export const deleteProgramItem = async (input: unknown): Promise<boolean> => {
  const actor = await requireScheduleManager();
  if (!actor) {
    return false;
  }
  const parsed = itemIdSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  return withTransaction(async (client) => {
    const deleted = await client.query<
      { title: string; eventDate: string } & QueryResultRow
    >(
      `DELETE FROM program_items
       WHERE id = $1
       RETURNING title, event_date::text AS "eventDate"`,
      [parsed.data],
    );
    const item = deleted.rows[0];
    if (!item) {
      return false;
    }
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "schedule.deleted",
      targetId: parsed.data,
      targetName: item.title,
      metadata: { eventDate: item.eventDate },
    });
    return true;
  });
};
