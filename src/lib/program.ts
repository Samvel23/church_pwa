import "server-only";

import type { QueryResultRow } from "pg";
import { z } from "zod";
import { query } from "../db/pool";
import type {
  Announcement,
  ApprovedUserOption,
  ProgramItem,
  PublicUser,
} from "../types/domain";
import { requireAdmin, requireApprovedUser } from "./auth";

const announcementInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(5_000),
  priority: z.enum(["normal", "urgent"]),
});

const eventDateSchema = z.iso.date().refine(
  (date) => date >= new Date().toISOString().slice(0, 10),
);

const createProgramItemSchema = z.object({
  eventDate: eventDateSchema,
  title: z.string().trim().min(1).max(200),
  ownerId: z.string().uuid(),
  notes: z.string().trim().max(2_000).transform((notes) => notes || null),
});

const updateProgramItemSchema = z.object({
  itemId: z.string().uuid(),
  eventDate: eventDateSchema,
  title: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(2_000).transform((notes) => notes || null),
});

const assignmentSchema = z.object({
  itemId: z.string().uuid(),
  ownerId: z.string().uuid(),
});

const itemIdSchema = z.string().uuid();

type AnnouncementRow = Announcement & QueryResultRow;
type ProgramItemRow = ProgramItem & QueryResultRow;
type ApprovedUserRow = ApprovedUserOption & QueryResultRow;
type AdminUserRow = PublicUser & QueryResultRow;

export const listAnnouncements = async (): Promise<Announcement[]> => {
  await requireApprovedUser();

  const result = await query<AnnouncementRow>(
    `SELECT announcements.id, announcements.title, announcements.body,
            announcements.priority, announcements.author_id AS "authorId",
            authors.name AS "authorName",
            announcements.created_at AS "createdAt"
     FROM announcements
     LEFT JOIN users AS authors
       ON authors.id = announcements.author_id AND authors.approved = TRUE
     ORDER BY announcements.created_at DESC
     LIMIT 100`,
    [],
  );

  return result.rows;
};

export const createAnnouncement = async (input: unknown): Promise<boolean> => {
  const user = await requireApprovedUser();
  const parsed = announcementInputSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  const result = await query(
    `INSERT INTO announcements (title, body, priority, author_id)
     VALUES ($1, $2, $3, $4)`,
    [parsed.data.title, parsed.data.body, parsed.data.priority, user.id],
  );

  return result.rowCount === 1;
};

export const deleteAnnouncement = async (input: unknown): Promise<boolean> => {
  const user = await requireApprovedUser();
  const parsed = itemIdSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  const result =
    user.role === "admin"
      ? await query("DELETE FROM announcements WHERE id = $1", [parsed.data])
      : await query(
          "DELETE FROM announcements WHERE id = $1 AND author_id = $2",
          [parsed.data, user.id],
        );

  return result.rowCount === 1;
};

export const listProgramItems = async (): Promise<ProgramItem[]> => {
  await requireApprovedUser();

  const result = await query<ProgramItemRow>(
    `SELECT items.id, items.event_date::text AS "eventDate", items.title,
            CASE WHEN owners.id IS NULL THEN NULL ELSE items.owner_id END AS "ownerId",
            owners.name AS "ownerName", items.notes,
            items.created_at AS "createdAt"
     FROM program_items AS items
     LEFT JOIN users AS owners
       ON owners.id = items.owner_id AND owners.approved = TRUE
     WHERE items.event_date >= CURRENT_DATE
     ORDER BY items.event_date, items.created_at
     LIMIT 200`,
    [],
  );

  return result.rows;
};

export const listApprovedUsers = async (): Promise<ApprovedUserOption[]> => {
  await requireApprovedUser();

  const result = await query<ApprovedUserRow>(
    `SELECT id, name
     FROM users
     WHERE approved = TRUE
     ORDER BY name`,
    [],
  );

  return result.rows;
};

export const listUsersForAdmin = async (): Promise<PublicUser[]> => {
  await requireAdmin();

  const result = await query<AdminUserRow>(
    `SELECT id, email, name, role, approved, created_at AS "createdAt"
     FROM users
     ORDER BY created_at DESC
     LIMIT 200`,
    [],
  );

  return result.rows;
};

export const createProgramItem = async (input: unknown): Promise<boolean> => {
  await requireApprovedUser();
  const parsed = createProgramItemSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  const result = await query(
    `INSERT INTO program_items (event_date, title, owner_id, notes)
     SELECT $1::date, $2, users.id, $4
     FROM users
     WHERE users.id = $3 AND users.approved = TRUE`,
    [
      parsed.data.eventDate,
      parsed.data.title,
      parsed.data.ownerId,
      parsed.data.notes,
    ],
  );

  return result.rowCount === 1;
};

export const updateProgramItem = async (input: unknown): Promise<boolean> => {
  await requireApprovedUser();
  const parsed = updateProgramItemSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  const result = await query(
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

  return result.rowCount === 1;
};

export const assignProgramItem = async (input: unknown): Promise<boolean> => {
  await requireApprovedUser();
  const parsed = assignmentSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  const result = await query(
    `UPDATE program_items
     SET owner_id = $2
     WHERE id = $1
       AND EXISTS (
         SELECT 1 FROM users
         WHERE users.id = $2 AND users.approved = TRUE
       )`,
    [parsed.data.itemId, parsed.data.ownerId],
  );

  return result.rowCount === 1;
};

export const deleteProgramItem = async (input: unknown): Promise<boolean> => {
  await requireApprovedUser();
  const parsed = itemIdSchema.safeParse(input);
  if (!parsed.success) {
    return false;
  }

  const result = await query("DELETE FROM program_items WHERE id = $1", [
    parsed.data,
  ]);
  return result.rowCount === 1;
};
