"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { QueryResultRow } from "pg";
import { z } from "zod";
import { query, withTransaction } from "../db/pool";
import type { FormActionState } from "../types/auth";
import type { UserRole } from "../types/domain";
import {
  assertSameOrigin,
  generateToken,
  hashPassword,
  hashToken,
  isRateLimited,
  verifyPassword,
} from "./security";
import { clearCurrentSession, createSession, requireAdmin } from "./auth";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  password: z.string().min(1).max(128),
});

const registrationSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  name: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128),
  inviteCode: z
    .string()
    .trim()
    .max(43)
    .transform((code) => code || undefined)
    .optional(),
});

const inviteSchema = z.object({
  role: z.enum(["admin", "member"]),
  expiresInHours: z.enum(["24", "168", "720"]).transform(Number),
});

const userIdSchema = z.object({
  userId: z.string().uuid(),
});

const approvalSchema = userIdSchema.extend({
  approved: z.enum(["true", "false"]).transform((value) => value === "true"),
});

const roleSchema = userIdSchema.extend({
  role: z.enum(["admin", "member"]),
});

const INVALID_CREDENTIALS = "Invalid credentials";
const RATE_LIMITED = "Too many attempts. Please try again later.";
const INVALID_INVITE = "Invalid or expired invite code.";
const DUMMY_PASSWORD_HASH = `scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA$${"0".repeat(128)}`;

const getFormValue = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

interface LoginRow {
  id: string;
  passwordHash: string;
}

interface InviteRow {
  id: string;
  role: UserRole;
}

interface CreatedUserRow {
  id: string;
}

export const loginAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  const requestHeaders = await headers();
  assertSameOrigin(requestHeaders);
  if (isRateLimited(requestHeaders, "login")) {
    return { message: RATE_LIMITED };
  }

  const parsed = loginSchema.safeParse({
    email: getFormValue(formData, "email"),
    password: getFormValue(formData, "password"),
  });
  if (!parsed.success) {
    return { message: INVALID_CREDENTIALS };
  }

  const result = await query<LoginRow & QueryResultRow>(
    `SELECT id, password_hash AS "passwordHash"
     FROM users
     WHERE email = $1`,
    [parsed.data.email],
  );
  const user = result.rows[0];
  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );
  if (!user || !passwordMatches) {
    return { message: INVALID_CREDENTIALS };
  }

  await createSession(user.id);
  revalidatePath("/");
  redirect("/");
};

export const registerAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  const requestHeaders = await headers();
  assertSameOrigin(requestHeaders);
  if (isRateLimited(requestHeaders, "registration")) {
    return { message: RATE_LIMITED };
  }

  const parsed = registrationSchema.safeParse({
    email: getFormValue(formData, "email"),
    name: getFormValue(formData, "name"),
    password: getFormValue(formData, "password"),
    inviteCode: getFormValue(formData, "inviteCode"),
  });
  if (!parsed.success) {
    return { message: "Check the registration details and try again." };
  }

  const inviteCode = parsed.data.inviteCode;
  if (inviteCode && isRateLimited(requestHeaders, "invite")) {
    return { message: RATE_LIMITED };
  }

  const registration = await withTransaction(async (client) => {
    let invite: InviteRow | undefined;
    if (inviteCode) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(inviteCode)) {
        return { kind: "invalid-invite" as const };
      }

      const inviteResult = await client.query<InviteRow & QueryResultRow>(
        `SELECT id, role
         FROM invites
         WHERE code_hash = $1
           AND used_at IS NULL
           AND expires_at > now()
         FOR UPDATE`,
        [hashToken(inviteCode)],
      );
      invite = inviteResult.rows[0];
      if (!invite) {
        return { kind: "invalid-invite" as const };
      }
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const approved = Boolean(invite);
    const role = invite?.role ?? "member";
    const inserted = await client.query<CreatedUserRow & QueryResultRow>(
      `INSERT INTO users (email, name, password_hash, role, approved)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [parsed.data.email, parsed.data.name, passwordHash, role, approved],
    );
    const user = inserted.rows[0];
    if (!user) {
      return { kind: "existing-account" as const };
    }

    if (invite) {
      const consumed = await client.query(
        `UPDATE invites
         SET used_by = $1, used_at = now()
         WHERE id = $2 AND used_by IS NULL AND used_at IS NULL
           AND expires_at > now()
         RETURNING id`,
        [user.id, invite.id],
      );
      if (consumed.rowCount !== 1) {
        throw new Error("Invite could not be consumed");
      }
    }

    return { kind: "created" as const, userId: user.id, approved };
  });

  if (registration.kind === "invalid-invite") {
    return { message: INVALID_INVITE };
  }
  if (registration.kind === "existing-account") {
    return { message: "Registration could not be completed." };
  }

  await createSession(registration.userId);
  revalidatePath("/");
  redirect("/");
};

export const logoutAction = async (): Promise<void> => {
  assertSameOrigin(await headers());
  await clearCurrentSession();
  revalidatePath("/");
  redirect("/");
};

export const generateInviteAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  const requestHeaders = await headers();
  assertSameOrigin(requestHeaders);
  if (isRateLimited(requestHeaders, "invite")) {
    return { message: RATE_LIMITED };
  }

  await requireAdmin();
  const parsed = inviteSchema.safeParse({
    role: getFormValue(formData, "role"),
    expiresInHours: getFormValue(formData, "expiresInHours"),
  });
  if (!parsed.success) {
    return { message: "Choose a valid invite role and expiry." };
  }

  const inviteCode = generateToken();
  const expiresAt = new Date(
    Date.now() + parsed.data.expiresInHours * 60 * 60 * 1000,
  );
  await query(
    "INSERT INTO invites (code_hash, role, expires_at) VALUES ($1, $2, $3)",
    [hashToken(inviteCode), parsed.data.role, expiresAt],
  );

  revalidatePath("/");
  return { message: "Invite created. Copy this code now.", inviteCode };
};

export const setUserApprovalAction = async (
  formData: FormData,
): Promise<void> => {
  assertSameOrigin(await headers());
  const admin = await requireAdmin();
  const parsed = approvalSchema.safeParse({
    userId: getFormValue(formData, "userId"),
    approved: getFormValue(formData, "approved"),
  });
  if (!parsed.success) {
    return;
  }
  if (admin.id === parsed.data.userId && !parsed.data.approved) {
    return;
  }

  await query(
    `WITH changed_user AS (
       UPDATE users SET approved = $2 WHERE id = $1 RETURNING id
     ),
     removed_sessions AS (
       DELETE FROM sessions
       WHERE user_id IN (SELECT id FROM changed_user) AND $2 = FALSE
       RETURNING id
     )
     SELECT id FROM changed_user`,
    [parsed.data.userId, parsed.data.approved],
  );
  revalidatePath("/");
};

export const changeUserRoleAction = async (
  formData: FormData,
): Promise<void> => {
  assertSameOrigin(await headers());
  const admin = await requireAdmin();
  const parsed = roleSchema.safeParse({
    userId: getFormValue(formData, "userId"),
    role: getFormValue(formData, "role"),
  });
  if (!parsed.success) {
    return;
  }
  if (admin.id === parsed.data.userId && parsed.data.role !== "admin") {
    return;
  }

  await query("UPDATE users SET role = $2 WHERE id = $1", [
    parsed.data.userId,
    parsed.data.role,
  ]);
  revalidatePath("/");
};
