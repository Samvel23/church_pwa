import "server-only";

import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import type { QueryResultRow } from "pg";
import packageJson from "../../package.json";
import { query } from "../db/pool";
import { formatDate, formatDateTime } from "../i18n/format";
import { getT } from "../i18n/getT";
import type { Locale } from "../i18n/config";
import type { MessageKey } from "../i18n/en";
import type { SessionUser } from "./auth";
import { getCurrentUser } from "./auth";
import { can, type AccountStatus, type UserRole } from "./permissions";

export interface DeveloperUser {
  id: string;
  displayName: string;
  role: UserRole;
  status: AccountStatus;
  activeSessions: number;
}

export interface PushUserSummary {
  id: string;
  displayName: string;
  active: number;
  dead: number;
}

export interface DeveloperOverview {
  currentUserId: string;
  appVersion: string;
  gitSha: string | null;
  buildTime: string | null;
  nodeVersion: string;
  serverTime: Date;
  timeZone: string;
  requestOverHttps: boolean;
  databaseConnected: boolean;
  databaseResponseMs: number | null;
  appliedMigrations: string[];
  pendingMigrations: number | null;
  environment: Array<{ name: string; isSet: boolean }>;
  roleCounts: Record<UserRole, number>;
  statusCounts: Record<AccountStatus, number>;
  activeSessions: number;
  users: DeveloperUser[];
  pushTotals: { active: number; dead: number };
  pushUsers: PushUserSummary[];
  mostRecentPushTest: {
    createdAt: Date;
    attempted: number;
    delivered: number;
    failed: number;
    removed: number;
  } | null;
}

export interface DeveloperAuditEntry {
  id: string;
  actorName: string;
  action: string;
  targetName: string | null;
  createdAt: Date;
  metadataSummary: string;
}

export interface DeveloperAuditFilters {
  action: string;
  actor: string;
  from: string;
  to: string;
  cursor: string;
}

export interface DeveloperAuditPage {
  entries: DeveloperAuditEntry[];
  nextCursor: string | null;
  filters: DeveloperAuditFilters;
  invalidFilters: boolean;
}

interface CountRow extends QueryResultRow {
  role: UserRole;
  status: AccountStatus;
  count: string;
}

interface UserRow extends QueryResultRow {
  id: string;
  displayName: string;
  role: UserRole;
  status: AccountStatus;
  activeSessions: string;
}

interface PushUserRow extends QueryResultRow {
  id: string;
  displayName: string;
  active: string;
  dead: string;
}

interface RecentPushTestRow extends QueryResultRow {
  createdAt: Date;
  attempted: string | null;
  delivered: string | null;
  failed: string | null;
  removed: string | null;
}

interface AuditRow extends QueryResultRow {
  id: string;
  actorName: string;
  action: string;
  targetName: string | null;
  createdAt: Date;
  metadata: unknown;
}

interface AuditCursor {
  createdAt: string;
  id: string;
}

const migrationsDirectory = resolve(process.cwd(), "db/migrations");
const migrationPattern = /^\d{4}_[a-z0-9_-]+\.sql$/;
const auditActions = [
  "invite.created",
  "invite.revoked",
  "user.approved",
  "user.rejected",
  "user.name_changed",
  "user.role_changed",
  "user.disabled",
  "user.enabled",
  "user.removed",
  "user.superadmin_provisioned",
  "announcement.created",
  "announcement.updated",
  "announcement.deleted",
  "schedule.created",
  "schedule.updated",
  "schedule.deleted",
  "developer.sessions_revoked",
  "developer.other_sessions_revoked",
  "developer.test_push_sent",
  "developer.test_push_failed",
  "developer.dead_push_pruned",
  "developer.expired_sessions_purged",
  "developer.old_invites_purged",
] as const;

const actionMessageKeys = {
  "invite.created": "developer.audit.action.inviteCreated",
  "invite.revoked": "developer.audit.action.inviteRevoked",
  "user.approved": "developer.audit.action.userApproved",
  "user.rejected": "developer.audit.action.userRejected",
  "user.name_changed": "developer.audit.action.userNameChanged",
  "user.role_changed": "developer.audit.action.userRoleChanged",
  "user.disabled": "developer.audit.action.userDisabled",
  "user.enabled": "developer.audit.action.userEnabled",
  "user.removed": "developer.audit.action.userRemoved",
  "user.superadmin_provisioned":
    "developer.audit.action.superadminProvisioned",
  "announcement.created": "developer.audit.action.announcementCreated",
  "announcement.updated": "developer.audit.action.announcementUpdated",
  "announcement.deleted": "developer.audit.action.announcementDeleted",
  "schedule.created": "developer.audit.action.scheduleCreated",
  "schedule.updated": "developer.audit.action.scheduleUpdated",
  "schedule.deleted": "developer.audit.action.scheduleDeleted",
  "developer.sessions_revoked": "developer.audit.action.sessionsRevoked",
  "developer.other_sessions_revoked":
    "developer.audit.action.otherSessionsRevoked",
  "developer.test_push_sent": "developer.audit.action.testPushSent",
  "developer.test_push_failed": "developer.audit.action.testPushFailed",
  "developer.dead_push_pruned": "developer.audit.action.deadPushPruned",
  "developer.expired_sessions_purged":
    "developer.audit.action.expiredSessionsPurged",
  "developer.old_invites_purged": "developer.audit.action.oldInvitesPurged",
} as const satisfies Record<
  (typeof auditActions)[number],
  MessageKey
>;

const metadataMessageKeys = {
  role: "developer.audit.meta.role",
  from: "developer.audit.meta.from",
  to: "developer.audit.meta.to",
  priority: "developer.audit.meta.priority",
  previousPriority: "developer.audit.meta.previousPriority",
  expiresAt: "developer.audit.meta.expiresAt",
  eventDate: "developer.audit.meta.eventDate",
  previousEventDate: "developer.audit.meta.previousEventDate",
  previousName: "developer.audit.meta.previousName",
  ownerDisplayName: "developer.audit.meta.assignedTo",
  previousOwnerDisplayName: "developer.audit.meta.previousAssignee",
  attempted: "developer.audit.meta.attempted",
  delivered: "developer.audit.meta.delivered",
  failed: "developer.audit.meta.failed",
  removed: "developer.audit.meta.removed",
  count: "developer.audit.meta.count",
  created: "developer.audit.meta.accountCreated",
} as const satisfies Record<string, MessageKey>;

const sensitiveTextPattern =
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|https?:\/\/\S+/gi;
const roleMessageKeys: Record<UserRole, MessageKey> = {
  member: "role.member",
  admin: "role.admin",
  superadmin: "role.superadmin",
};

const safeText = (value: string, redactedLabel: string): string =>
  value.replace(sensitiveTextPattern, redactedLabel).slice(0, 200);

export const getDeveloperAuditOptions = (
  locale: Locale,
): Array<{ value: string; label: string }> => {
  const t = getT(locale);
  return auditActions.map((value) => ({
    value,
    label: t(actionMessageKeys[value]),
  }));
};

export const requireDeveloper = async (): Promise<SessionUser> => {
  const actor = await getCurrentUser();
  if (!actor) {
    notFound();
  }
  if (!can(actor, "developer:access")) {
    notFound();
  }
  return actor;
};

const summarizeMetadata = (
  metadata: unknown,
  locale: Locale,
): string => {
  if (
    typeof metadata !== "object" ||
    metadata === null ||
    Array.isArray(metadata)
  ) {
    return "";
  }

  const t = getT(locale);
  const redacted = t("developer.audit.redacted");
  return Object.entries(metadata)
    .filter(([key]) => Object.hasOwn(metadataMessageKeys, key))
    .map(([key, value]) => {
      if (
        typeof value !== "string" &&
        typeof value !== "number" &&
        typeof value !== "boolean"
      ) {
        return null;
      }

      let rendered = String(value);
      if (key === "role" || key === "from" || key === "to") {
        rendered =
          value === "superadmin" || value === "admin" || value === "member"
            ? t(roleMessageKeys[value])
            : redacted;
      } else if (key === "priority" || key === "previousPriority") {
        rendered =
          value === "normal" || value === "urgent"
            ? t(value === "normal" ? "announcements.normal" : "announcements.urgent")
            : redacted;
      } else if (key === "expiresAt" || key === "eventDate" || key === "previousEventDate") {
        const date = new Date(String(value));
        rendered = Number.isNaN(date.getTime())
          ? redacted
          : key === "expiresAt"
            ? formatDateTime(date, locale)
            : formatDate(date, locale);
      } else if (key === "created") {
        rendered = value === true ? t("developer.audit.created") : t("developer.audit.promoted");
      } else if (typeof value === "string") {
        rendered = safeText(value, redacted);
      } else {
        rendered = new Intl.NumberFormat(locale === "hy" ? "hy-AM" : "en-GB").format(
          Number(value),
        );
      }

      const labelKey = metadataMessageKeys[
        key as keyof typeof metadataMessageKeys
      ];
      return `${t(labelKey)}: ${rendered}`;
    })
    .filter((entry): entry is string => entry !== null)
    .join(" · ");
};

export const getDeveloperOverview = async (
  locale: Locale,
): Promise<DeveloperOverview> => {
  const actor = await requireDeveloper();
  const requestHeaders = await headers();
  const t = getT(locale);
  const migrationFiles = (await readdir(migrationsDirectory))
    .filter((filename) => migrationPattern.test(filename))
    .sort();

  let databaseConnected = false;
  let databaseResponseMs: number | null = null;
  let appliedMigrations: string[] = [];
  let pendingMigrations: number | null = null;

  const startedAt = performance.now();
  try {
    await query("SELECT 1", []);
    databaseConnected = true;
    databaseResponseMs = Math.round(performance.now() - startedAt);
    const migrationResult = await query<{ id: string } & QueryResultRow>(
      "SELECT id FROM schema_migrations ORDER BY id",
      [],
    );
    appliedMigrations = migrationResult.rows.map((row) => row.id);
    pendingMigrations = migrationFiles.filter(
      (filename) => !appliedMigrations.includes(filename),
    ).length;
  } catch {
    console.error("Developer database health or migration check failed.");
  }

  const [
    countsResult,
    usersResult,
    activeSessionsResult,
    pushTotalsResult,
    pushUsersResult,
    latestPushResult,
  ] =
    await Promise.all([
      query<CountRow>(
        `SELECT role,
                CASE
                  WHEN disabled THEN 'disabled'
                  WHEN approved THEN 'approved'
                  ELSE 'pending'
                END AS status,
                count(*)::text AS count
         FROM users
         GROUP BY role, status`,
        [],
      ),
      query<UserRow>(
        `SELECT users.id, users.display_name AS "displayName", users.role,
                CASE
                  WHEN users.disabled THEN 'disabled'
                  WHEN users.approved THEN 'approved'
                  ELSE 'pending'
                END AS status,
                count(sessions.id) FILTER (
                  WHERE sessions.expires_at > now()
                )::text AS "activeSessions"
         FROM users
         LEFT JOIN sessions ON sessions.user_id = users.id
         GROUP BY users.id
         ORDER BY users.display_name, users.id`,
        [],
      ),
      query<{ count: string } & QueryResultRow>(
        "SELECT count(*)::text AS count FROM sessions WHERE expires_at > now()",
        [],
      ),
      query<{ active: string; dead: string } & QueryResultRow>(
        `SELECT count(*) FILTER (WHERE dead_at IS NULL)::text AS active,
                count(*) FILTER (WHERE dead_at IS NOT NULL)::text AS dead
         FROM push_subscriptions`,
        [],
      ),
      query<PushUserRow>(
        `SELECT users.id, users.display_name AS "displayName",
                count(subscriptions.id) FILTER (
                  WHERE subscriptions.dead_at IS NULL
                )::text AS active,
                count(subscriptions.id) FILTER (
                  WHERE subscriptions.dead_at IS NOT NULL
                )::text AS dead
         FROM users
         LEFT JOIN push_subscriptions AS subscriptions
           ON subscriptions.user_id = users.id
         GROUP BY users.id
         HAVING count(subscriptions.id) > 0
         ORDER BY users.display_name, users.id`,
        [],
      ),
      query<RecentPushTestRow>(
        `SELECT created_at AS "createdAt",
                metadata->>'attempted' AS attempted,
                metadata->>'delivered' AS delivered,
                metadata->>'failed' AS failed,
                metadata->>'removed' AS removed
         FROM audit_log
         WHERE action IN ('developer.test_push_sent', 'developer.test_push_failed')
         ORDER BY created_at DESC, id DESC
         LIMIT 1`,
        [],
      ),
    ]);

  const roleCounts: Record<UserRole, number> = {
    superadmin: 0,
    admin: 0,
    member: 0,
  };
  const statusCounts: Record<AccountStatus, number> = {
    pending: 0,
    approved: 0,
    disabled: 0,
  };
  for (const row of countsResult.rows) {
    roleCounts[row.role] += Number(row.count);
    statusCounts[row.status] += Number(row.count);
  }

  const variableNames = [
    "DATABASE_URL",
    "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
    "VAPID_SUBJECT",
    "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY",
  ];

  return {
    currentUserId: actor.id,
    appVersion: packageJson.version,
    gitSha: process.env.GIT_SHA || null,
    buildTime: process.env.BUILD_TIME || null,
    nodeVersion: process.version,
    serverTime: new Date(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    requestOverHttps:
      requestHeaders.get("x-forwarded-proto")?.split(",")[0].trim() ===
        "https" || requestHeaders.get("x-forwarded-ssl") === "on",
    databaseConnected,
    databaseResponseMs,
    appliedMigrations,
    pendingMigrations,
    environment: variableNames.map((name) => ({
      name,
      isSet: Boolean(process.env[name]?.trim()),
    })),
    roleCounts,
    statusCounts,
    activeSessions: Number(activeSessionsResult.rows[0]?.count ?? 0),
    users: usersResult.rows.map((user) => ({
      ...user,
      displayName: safeText(user.displayName, t("developer.audit.redacted")),
      activeSessions: Number(user.activeSessions),
    })),
    pushTotals: {
      active: Number(pushTotalsResult.rows[0]?.active ?? 0),
      dead: Number(pushTotalsResult.rows[0]?.dead ?? 0),
    },
    pushUsers: pushUsersResult.rows.map((user) => ({
      ...user,
      displayName: safeText(user.displayName, t("developer.audit.redacted")),
      active: Number(user.active),
      dead: Number(user.dead),
    })),
    mostRecentPushTest: latestPushResult.rows[0]
      ? {
          createdAt: latestPushResult.rows[0].createdAt,
          attempted: Number(latestPushResult.rows[0].attempted ?? 0),
          delivered: Number(latestPushResult.rows[0].delivered ?? 0),
          failed: Number(latestPushResult.rows[0].failed ?? 0),
          removed: Number(latestPushResult.rows[0].removed ?? 0),
        }
      : null,
  };
};

const parseAuditCursor = (cursor: string): AuditCursor | null => {
  if (cursor.length > 256) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("createdAt" in parsed) ||
      !("id" in parsed)
    ) {
      return null;
    }

    const values = parsed as { createdAt: unknown; id: unknown };
    if (
      typeof values.createdAt !== "string" ||
      Number.isNaN(Date.parse(values.createdAt)) ||
      typeof values.id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        values.id,
      )
    ) {
      return null;
    }

    return {
      createdAt: new Date(values.createdAt).toISOString(),
      id: values.id,
    };
  } catch {
    return null;
  }
};

export const getDeveloperAuditPage = async (
  input: Record<string, string | undefined>,
  locale: Locale,
): Promise<DeveloperAuditPage> => {
  await requireDeveloper();
  const filters: DeveloperAuditFilters = {
    action: input.action ?? "",
    actor: input.actor?.trim() ?? "",
    from: input.from ?? "",
    to: input.to ?? "",
    cursor: input.cursor ?? "",
  };

  const invalidFilters =
    filters.action !== "" &&
    !auditActions.includes(filters.action as (typeof auditActions)[number]);
  if (invalidFilters) {
    return { entries: [], nextCursor: null, filters, invalidFilters: true };
  }
  const cursor = filters.cursor ? parseAuditCursor(filters.cursor) : null;
  if (filters.cursor && !cursor) {
    return { entries: [], nextCursor: null, filters, invalidFilters: true };
  }
  if (filters.actor.length > 60 || filters.from.length > 10 || filters.to.length > 10) {
    return { entries: [], nextCursor: null, filters, invalidFilters: true };
  }

  const values: unknown[] = [];
  const conditions: string[] = [];
  const addValue = (value: unknown): string => {
    values.push(value);
    return `$${values.length}`;
  };
  if (filters.action) {
    conditions.push(`action = ${addValue(filters.action)}`);
  }
  if (filters.actor) {
    conditions.push(
      `actor_name ILIKE ${addValue(`%${filters.actor.replace(/[%_\\]/g, "\\$&")}%`)} ESCAPE '\\'`,
    );
  }
  const isDate = (value: string): boolean =>
    (() => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
      }
      const date = new Date(`${value}T00:00:00.000Z`);
      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    })();
  if (filters.from && isDate(filters.from)) {
    conditions.push(`created_at >= ${addValue(filters.from)}::date`);
  } else if (filters.from) {
    return { entries: [], nextCursor: null, filters, invalidFilters: true };
  }
  if (filters.to && isDate(filters.to)) {
    conditions.push(
      `created_at < (${addValue(filters.to)}::date + interval '1 day')`,
    );
  } else if (filters.to) {
    return { entries: [], nextCursor: null, filters, invalidFilters: true };
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    return { entries: [], nextCursor: null, filters, invalidFilters: true };
  }
  if (cursor) {
    const cursorDate = addValue(cursor.createdAt);
    const cursorId = addValue(cursor.id);
    conditions.push(
      `(created_at < ${cursorDate}::timestamptz OR (created_at = ${cursorDate}::timestamptz AND id < ${cursorId}::uuid))`,
    );
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";
  const rows = await query<AuditRow>(
    `SELECT id, actor_name AS "actorName", action,
            target_name AS "targetName", created_at AS "createdAt", metadata
     FROM audit_log
     ${whereClause}
     ORDER BY created_at DESC, id DESC
     LIMIT 26`,
    values,
  );

  const pageRows = rows.rows.slice(0, 25);
  const last = pageRows.at(-1);
  const nextCursor =
    rows.rows.length > 25 && last
      ? Buffer.from(
          JSON.stringify({
            createdAt: last.createdAt.toISOString(),
            id: last.id,
          }),
        ).toString("base64url")
      : null;
  const t = getT(locale);
  const entries = pageRows.map((row) => {
    const actionKey =
      actionMessageKeys[row.action as keyof typeof actionMessageKeys];
    return {
      id: row.id,
      actorName: safeText(row.actorName, t("developer.audit.redacted")),
      action: actionKey ? t(actionKey) : t("developer.audit.otherAction"),
      targetName: row.targetName
        ? safeText(row.targetName, t("developer.audit.redacted"))
        : null,
      createdAt: row.createdAt,
      metadataSummary: summarizeMetadata(row.metadata, locale),
    };
  });

  return { entries, nextCursor, filters, invalidFilters };
};
