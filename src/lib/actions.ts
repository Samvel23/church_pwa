"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { PoolClient, QueryResultRow } from "pg";
import { z } from "zod";
import { query, withTransaction } from "../db/pool";
import type { FormActionState } from "../types/auth";
import type { InviteRole, UserRole } from "../types/domain";
import { writeAuditEntry } from "./audit";
import {
  clearCurrentSession,
  createSession,
  requireApprovedUser,
} from "./auth";
import { displayNameSchema } from "./display-name";
import {
  can,
  isLastActiveSuperadmin,
  roleRanks,
  type PermissionTarget,
} from "./permissions";
import {
  assertSameOrigin,
  generateToken,
  hashPassword,
  hashToken,
  isRateLimited,
  verifyPassword,
} from "./security";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  password: z.string().min(1).max(128),
});

const registrationSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  displayName: displayNameSchema,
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

const userIdSchema = z.object({ userId: z.string().uuid() });
const approvalSchema = userIdSchema.extend({
  approved: z.enum(["true", "false"]).transform((value) => value === "true"),
});
const roleSchema = userIdSchema.extend({
  role: z.enum(["admin", "member"]),
});
const nameSchema = userIdSchema.extend({ displayName: displayNameSchema });
const disableSchema = userIdSchema.extend({
  disabled: z.enum(["true", "false"]).transform((value) => value === "true"),
});
const inviteIdSchema = z.object({ inviteId: z.string().uuid() });

const INVALID_CREDENTIALS = "ERR_INVALID_CREDENTIALS";
const RATE_LIMITED = "ERR_RATE_LIMITED";
const INVALID_INVITE = "ERR_INVALID_INVITE";
const INVALID_REGISTRATION = "ERR_INVALID_REGISTRATION";
const REGISTRATION_FAILED = "ERR_REGISTRATION_FAILED";
const INVALID_INVITE_OPTIONS = "ERR_INVALID_INVITE_OPTIONS";
const PERMISSION_DENIED = "ERR_PERMISSION_DENIED";
const INVALID_INPUT = "ERR_INVALID_INPUT";
const RECORD_NOT_FOUND = "ERR_RECORD_NOT_FOUND";
const LAST_SUPERADMIN = "ERR_LAST_SUPERADMIN";
const NO_CHANGE = "ERR_NO_CHANGE";
const INVITE_CREATED = "OK_INVITE_CREATED";
const INVITE_REVOKED = "OK_INVITE_REVOKED";
const USER_APPROVED = "OK_USER_APPROVED";
const USER_REJECTED = "OK_USER_REJECTED";
const NAME_UPDATED = "OK_NAME_UPDATED";
const ROLE_UPDATED = "OK_ROLE_UPDATED";
const USER_DISABLED = "OK_USER_DISABLED";
const USER_ENABLED = "OK_USER_ENABLED";
const USER_REMOVED = "OK_USER_REMOVED";

const getFormValue = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

interface LoginRow extends QueryResultRow {
  id: string;
  passwordHash: string;
  disabled: boolean;
}

interface InviteRow extends QueryResultRow {
  id: string;
  role: InviteRole;
  createdBy: string | null;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

interface UserRow extends QueryResultRow {
  id: string;
  displayName: string;
  role: UserRole;
  approved: boolean;
  disabled: boolean;
}

interface SuperadminRow extends QueryResultRow {
  id: string;
  approved: boolean;
  disabled: boolean;
}

const lockSuperadmins = async (
  client: PoolClient,
): Promise<SuperadminRow[]> => {
  const result = await client.query<SuperadminRow>(
    `SELECT id, approved, disabled
     FROM users
     WHERE role = 'superadmin'
     ORDER BY id
     FOR UPDATE`,
  );
  return result.rows;
};

const permissionTarget = (user: UserRow): PermissionTarget => ({
  id: user.id,
  role: user.role,
  status: user.disabled
    ? "disabled"
    : user.approved
      ? "approved"
      : "pending",
});

const revalidateAccountViews = (): void => {
  revalidatePath("/");
  revalidatePath("/account");
};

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

  const result = await query<LoginRow>(
    `SELECT id, password_hash AS "passwordHash", disabled
     FROM users
     WHERE email = $1`,
    [parsed.data.email],
  );
  const user = result.rows[0];
  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? `scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA$${"0".repeat(128)}`,
  );
  if (!user || !passwordMatches || user.disabled) {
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
    displayName: getFormValue(formData, "displayName"),
    password: getFormValue(formData, "password"),
    inviteCode: getFormValue(formData, "inviteCode"),
  });
  if (!parsed.success) {
    return { message: INVALID_REGISTRATION };
  }

  const inviteCode = parsed.data.inviteCode;
  if (inviteCode && isRateLimited(requestHeaders, "invite")) {
    return { message: RATE_LIMITED };
  }

  const registration = await withTransaction(async (client) => {
    let invite: Pick<InviteRow, "id" | "role"> | undefined;
    if (inviteCode) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(inviteCode)) {
        return { kind: "invalid-invite" as const };
      }

      const inviteResult = await client.query<
        Pick<InviteRow, "id" | "role"> & QueryResultRow
      >(
        `SELECT id, role
         FROM invites
         WHERE code_hash = $1
           AND used_at IS NULL
           AND revoked_at IS NULL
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
    const approved = invite !== undefined;
    const role = invite?.role ?? "member";
    const inserted = await client.query<{ id: string } & QueryResultRow>(
      `INSERT INTO users
         (email, name, display_name, password_hash, role, approved)
       VALUES ($1, $2, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [
        parsed.data.email,
        parsed.data.displayName,
        passwordHash,
        role,
        approved,
      ],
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
           AND revoked_at IS NULL AND expires_at > now()
         RETURNING id`,
        [user.id, invite.id],
      );
      if (consumed.rowCount !== 1) {
        throw new Error("Invite could not be consumed");
      }
    }

    return { kind: "created" as const, userId: user.id };
  });

  if (registration.kind === "invalid-invite") {
    return { message: INVALID_INVITE };
  }
  if (registration.kind === "existing-account") {
    return { message: REGISTRATION_FAILED };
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

  const actor = await requireApprovedUser();
  const parsed = inviteSchema.safeParse({
    role: getFormValue(formData, "role"),
    expiresInHours: getFormValue(formData, "expiresInHours"),
  });
  if (!parsed.success) {
    return { message: INVALID_INVITE_OPTIONS };
  }
  const allowed =
    parsed.data.role === "admin"
      ? can(actor, "create-admin-invite")
      : can(actor, "create-member-invite");
  if (!allowed) {
    return { message: PERMISSION_DENIED };
  }

  const inviteCode = generateToken();
  const expiresAt = new Date(
    Date.now() + parsed.data.expiresInHours * 60 * 60 * 1000,
  );
  await withTransaction(async (client) => {
    const inserted = await client.query<{ id: string } & QueryResultRow>(
      `INSERT INTO invites (code_hash, role, expires_at, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [hashToken(inviteCode), parsed.data.role, expiresAt, actor.id],
    );
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "invite.created",
      targetId: inserted.rows[0].id,
      targetName: `${parsed.data.role} invite`,
      metadata: { role: parsed.data.role, expiresAt: expiresAt.toISOString() },
    });
  });

  revalidatePath("/");
  return { message: INVITE_CREATED, inviteCode };
};

export const revokeInviteAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  const parsed = inviteIdSchema.safeParse({
    inviteId: getFormValue(formData, "inviteId"),
  });
  if (!parsed.success) {
    return { message: INVALID_INPUT };
  }

  const result = await withTransaction(async (client) => {
    const locked = await client.query<InviteRow>(
      `SELECT id, role, created_by AS "createdBy", expires_at AS "expiresAt",
              used_at AS "usedAt", revoked_at AS "revokedAt"
       FROM invites
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.inviteId],
    );
    const invite = locked.rows[0];
    if (!invite) {
      return RECORD_NOT_FOUND;
    }
    if (
      !can(actor, "revoke-invite", {
        id: invite.id,
        role: invite.role,
        createdBy: invite.createdBy,
      })
    ) {
      return PERMISSION_DENIED;
    }
    if (
      invite.usedAt ||
      invite.revokedAt ||
      invite.expiresAt.getTime() <= Date.now()
    ) {
      return NO_CHANGE;
    }

    await client.query("UPDATE invites SET revoked_at = now() WHERE id = $1", [
      invite.id,
    ]);
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "invite.revoked",
      targetId: invite.id,
      targetName: `${invite.role} invite`,
      metadata: { role: invite.role },
    });
    return INVITE_REVOKED;
  });

  if (result === INVITE_REVOKED) {
    revalidatePath("/");
  }
  return { message: result };
};

export const setUserApprovalAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  const parsed = approvalSchema.safeParse({
    userId: getFormValue(formData, "userId"),
    approved: getFormValue(formData, "approved"),
  });
  if (!parsed.success) {
    return { message: INVALID_INPUT };
  }

  const result = await withTransaction(async (client) => {
    await lockSuperadmins(client);
    const locked = await client.query<UserRow>(
      `SELECT id, display_name AS "displayName", role, approved, disabled
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.userId],
    );
    const user = locked.rows[0];
    if (!user) {
      return RECORD_NOT_FOUND;
    }
    if (!can(actor, "review-pending-user", permissionTarget(user))) {
      return PERMISSION_DENIED;
    }

    if (parsed.data.approved) {
      await client.query(
        `UPDATE users SET role = 'member', approved = TRUE WHERE id = $1`,
        [user.id],
      );
      await writeAuditEntry(client, {
        actorId: actor.id,
        actorName: actor.displayName,
        action: "user.approved",
        targetId: user.id,
        targetName: user.displayName,
      });
      return USER_APPROVED;
    }

    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "user.rejected",
      targetId: user.id,
      targetName: user.displayName,
    });
    await client.query("DELETE FROM users WHERE id = $1", [user.id]);
    return USER_REJECTED;
  });

  if (result === USER_APPROVED) {
    revalidatePath("/");
  }
  return { message: result };
};

export const editOwnNameAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  const parsed = displayNameSchema.safeParse(
    getFormValue(formData, "displayName"),
  );
  if (!parsed.success || !can(actor, "edit-own-name", actor)) {
    return { message: INVALID_INPUT };
  }

  await query("UPDATE users SET name = $2, display_name = $2 WHERE id = $1", [
    actor.id,
    parsed.data,
  ]);
  revalidateAccountViews();
  return { message: NAME_UPDATED };
};

export const editUserNameAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  const parsed = nameSchema.safeParse({
    userId: getFormValue(formData, "userId"),
    displayName: getFormValue(formData, "displayName"),
  });
  if (!parsed.success) {
    return { message: INVALID_INPUT };
  }

  const result = await withTransaction(async (client) => {
    const locked = await client.query<UserRow>(
      `SELECT id, display_name AS "displayName", role, approved, disabled
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.userId],
    );
    const user = locked.rows[0];
    if (!user) {
      return RECORD_NOT_FOUND;
    }
    if (!can(actor, "edit-user-name", permissionTarget(user))) {
      return PERMISSION_DENIED;
    }

    await client.query(
      "UPDATE users SET name = $2, display_name = $2 WHERE id = $1",
      [user.id, parsed.data.displayName],
    );
    if (actor.id !== user.id) {
      await writeAuditEntry(client, {
        actorId: actor.id,
        actorName: actor.displayName,
        action: "user.name_changed",
        targetId: user.id,
        targetName: parsed.data.displayName,
        metadata: { previousName: user.displayName },
      });
    }
    return NAME_UPDATED;
  });

  if (result === NAME_UPDATED) {
    revalidateAccountViews();
  }
  return { message: result };
};

export const changeUserRoleAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  const parsed = roleSchema.safeParse({
    userId: getFormValue(formData, "userId"),
    role: getFormValue(formData, "role"),
  });
  if (!parsed.success) {
    return { message: INVALID_INPUT };
  }

  const result = await withTransaction(async (client) => {
    const superadmins = await lockSuperadmins(client);
    const locked = await client.query<UserRow>(
      `SELECT id, display_name AS "displayName", role, approved, disabled
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.userId],
    );
    const user = locked.rows[0];
    if (!user) {
      return RECORD_NOT_FOUND;
    }
    if (
      user.role === "superadmin" &&
      user.approved &&
      !user.disabled &&
      isLastActiveSuperadmin(
        superadmins.filter((admin) => admin.approved && !admin.disabled).length,
      )
    ) {
      return LAST_SUPERADMIN;
    }
    if (!can(actor, "change-user-role", permissionTarget(user))) {
      return PERMISSION_DENIED;
    }
    if (user.role === parsed.data.role) {
      return NO_CHANGE;
    }

    await client.query("UPDATE users SET role = $2 WHERE id = $1", [
      user.id,
      parsed.data.role,
    ]);
    if (roleRanks[user.role] > roleRanks[parsed.data.role]) {
      await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
    }
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "user.role_changed",
      targetId: user.id,
      targetName: user.displayName,
      metadata: { from: user.role, to: parsed.data.role },
    });
    return ROLE_UPDATED;
  });

  if (result === ROLE_UPDATED) {
    revalidatePath("/");
  }
  return { message: result };
};

export const setUserDisabledAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  const parsed = disableSchema.safeParse({
    userId: getFormValue(formData, "userId"),
    disabled: getFormValue(formData, "disabled"),
  });
  if (!parsed.success) {
    return { message: INVALID_INPUT };
  }

  const result = await withTransaction(async (client) => {
    const superadmins = await lockSuperadmins(client);
    const locked = await client.query<UserRow>(
      `SELECT id, display_name AS "displayName", role, approved, disabled
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.userId],
    );
    const user = locked.rows[0];
    if (!user) {
      return RECORD_NOT_FOUND;
    }
    if (
      parsed.data.disabled &&
      user.role === "superadmin" &&
      user.approved &&
      !user.disabled &&
      isLastActiveSuperadmin(
        superadmins.filter((admin) => admin.approved && !admin.disabled).length,
      )
    ) {
      return LAST_SUPERADMIN;
    }
    const action = parsed.data.disabled ? "disable-user" : "enable-user";
    if (!can(actor, action, permissionTarget(user))) {
      return PERMISSION_DENIED;
    }
    if (user.disabled === parsed.data.disabled) {
      return NO_CHANGE;
    }

    await client.query("UPDATE users SET disabled = $2 WHERE id = $1", [
      user.id,
      parsed.data.disabled,
    ]);
    if (parsed.data.disabled) {
      await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
      await client.query(
        "DELETE FROM push_subscriptions WHERE user_id = $1",
        [user.id],
      );
    }
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: parsed.data.disabled ? "user.disabled" : "user.enabled",
      targetId: user.id,
      targetName: user.displayName,
    });
    return parsed.data.disabled ? USER_DISABLED : USER_ENABLED;
  });

  if (result === USER_DISABLED || result === USER_ENABLED) {
    revalidatePath("/");
  }
  return { message: result };
};

export const removeUserAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  const parsed = userIdSchema.safeParse({
    userId: getFormValue(formData, "userId"),
  });
  if (!parsed.success) {
    return { message: INVALID_INPUT };
  }

  const result = await withTransaction(async (client) => {
    const superadmins = await lockSuperadmins(client);
    const locked = await client.query<UserRow>(
      `SELECT id, display_name AS "displayName", role, approved, disabled
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [parsed.data.userId],
    );
    const user = locked.rows[0];
    if (!user) {
      return RECORD_NOT_FOUND;
    }
    if (
      user.role === "superadmin" &&
      user.approved &&
      !user.disabled &&
      isLastActiveSuperadmin(
        superadmins.filter((admin) => admin.approved && !admin.disabled).length,
      )
    ) {
      return LAST_SUPERADMIN;
    }
    if (!can(actor, "remove-user", permissionTarget(user))) {
      return PERMISSION_DENIED;
    }

    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: "user.removed",
      targetId: user.id,
      targetName: user.displayName,
    });
    await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
    await client.query(
      "DELETE FROM push_subscriptions WHERE user_id = $1",
      [user.id],
    );
    await client.query("DELETE FROM users WHERE id = $1", [user.id]);
    return USER_REMOVED;
  });

  return { message: result };
};
