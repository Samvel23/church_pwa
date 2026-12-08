import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { QueryResultRow } from "pg";
import { query, withTransaction } from "../db/pool";
import type { PublicUser } from "../types/domain";
import { can, type PermissionActor, type UserRole } from "./permissions";
import { generateToken, hashToken } from "./security";

const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-church-program-session"
    : "church-program-session";

export interface SessionUser extends PermissionActor {
  displayName: string;
}

interface SessionUserRow extends QueryResultRow {
  id: string;
  displayName: string;
  role: UserRole;
  approved: boolean;
  disabled: boolean;
}

export const createSession = async (userId: string): Promise<void> => {
  const cookieStore = await cookies();
  const previousToken = cookieStore.get(SESSION_COOKIE)?.value;
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await withTransaction(async (client) => {
    if (previousToken && SESSION_TOKEN_PATTERN.test(previousToken)) {
      await client.query("DELETE FROM sessions WHERE token_hash = $1", [
        hashToken(previousToken),
      ]);
    }

    await client.query(
      "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
      [userId, hashToken(token), expiresAt],
    );
  });

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
  });
};

export const clearCurrentSession = async (): Promise<void> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token && SESSION_TOKEN_PATTERN.test(token)) {
    await query("DELETE FROM sessions WHERE token_hash = $1", [
      hashToken(token),
    ]);
  }

  cookieStore.delete(SESSION_COOKIE);
};

export const getCurrentSessionTokenHash = async (): Promise<string | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token && SESSION_TOKEN_PATTERN.test(token) ? hashToken(token) : null;
};

export const getCurrentUser = async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !SESSION_TOKEN_PATTERN.test(token)) {
    return null;
  }

  const result = await query<SessionUserRow>(
    `SELECT users.id, users.display_name AS "displayName", users.role,
            users.approved, users.disabled
     FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = $1
       AND sessions.expires_at > now()`,
    [hashToken(token)],
  );

  return result.rows[0] ?? null;
};

export const requireApprovedUser = async (): Promise<SessionUser> => {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }
  if (!can(user, "view-team-data")) {
    redirect("/");
  }

  return user;
};

export const requireAdmin = async (): Promise<SessionUser> => {
  const user = await requireApprovedUser();
  if (!can(user, "manage-announcements")) {
    redirect("/");
  }

  return user;
};

export const requireSuperAdmin = async (): Promise<SessionUser> => {
  const user = await requireApprovedUser();
  if (!can(user, "view-audit-log")) {
    redirect("/");
  }

  return user;
};

export const toPublicUser = (user: SessionUser): PublicUser => ({
  id: user.id,
  displayName: user.displayName,
  role: user.role,
});
