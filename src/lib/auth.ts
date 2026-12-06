import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { QueryResultRow } from "pg";
import { query, withTransaction } from "../db/pool";
import type { PublicUser } from "../types/domain";
import { generateToken, hashToken } from "./security";

const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-church-program-session"
    : "church-program-session";

type PublicUserRow = PublicUser & QueryResultRow;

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

export const getCurrentUser = async (): Promise<PublicUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !SESSION_TOKEN_PATTERN.test(token)) {
    return null;
  }

  const result = await query<PublicUserRow>(
    `SELECT users.id, users.email, users.name, users.role, users.approved,
            users.created_at AS "createdAt"
     FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = $1
       AND sessions.expires_at > now()`,
    [hashToken(token)],
  );

  return result.rows[0] ?? null;
};

export const requireApprovedUser = async (): Promise<PublicUser> => {
  const user = await getCurrentUser();
  if (!user?.approved) {
    redirect("/");
  }

  return user;
};

export const requireAdmin = async (): Promise<PublicUser> => {
  const user = await requireApprovedUser();
  if (user.role !== "admin") {
    redirect("/");
  }

  return user;
};
