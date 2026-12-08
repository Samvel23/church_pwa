"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { withTransaction } from "../../src/db/pool";
import type { FormActionState } from "../../src/types/auth";
import { writeAuditEntry } from "../../src/lib/audit";
import { getCurrentSessionTokenHash } from "../../src/lib/auth";
import { requireDeveloper } from "../../src/lib/developer";
import { isRateLimited, assertSameOrigin } from "../../src/lib/security";
import { sendTestPushToUser } from "../../src/lib/push";
import { locales } from "../../src/i18n/config";

const operationSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("revoke-user-sessions"),
    targetId: z.string().uuid(),
  }),
  z.object({ operation: z.literal("revoke-other-sessions") }),
  z.object({
    operation: z.literal("send-test-push"),
    locale: z.enum(locales),
  }),
  z.object({ operation: z.literal("prune-dead-push") }),
  z.object({ operation: z.literal("purge-expired-sessions") }),
  z.object({ operation: z.literal("purge-old-invites") }),
]);

const getFormValue = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

export const developerAction = async (
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> => {
  const actor = await requireDeveloper();
  const requestHeaders = await headers();
  assertSameOrigin(requestHeaders);
  if (isRateLimited(requestHeaders, "developer")) {
    return { message: "ERR_RATE_LIMITED" };
  }

  const parsed = operationSchema.safeParse({
    operation: getFormValue(formData, "operation"),
    targetId: getFormValue(formData, "targetId"),
    locale: getFormValue(formData, "locale"),
  });
  if (!parsed.success) {
    return { message: "ERR_DEVELOPER_INVALID_INPUT" };
  }

  if (parsed.data.operation === "revoke-user-sessions") {
    const targetId = parsed.data.targetId;
    if (targetId === actor.id) {
      return { message: "ERR_PERMISSION_DENIED" };
    }
    const result = await withTransaction(async (client) => {
      const userResult = await client.query<{ id: string; displayName: string }>(
        `SELECT id, display_name AS "displayName"
         FROM users
         WHERE id = $1
         FOR SHARE`,
        [targetId],
      );
      const target = userResult.rows[0];
      if (!target) {
        return "ERR_RECORD_NOT_FOUND";
      }

      const deleted = await client.query(
        "DELETE FROM sessions WHERE user_id = $1",
        [target.id],
      );
      await writeAuditEntry(client, {
        actorId: actor.id,
        actorName: actor.displayName,
        action: "developer.sessions_revoked",
        targetId: target.id,
        targetName: target.displayName,
        metadata: { count: deleted.rowCount ?? 0 },
      });
      return "OK_DEVELOPER_USER_SESSIONS_REVOKED";
    });
    revalidatePath("/developer");
    return { message: result };
  }

  if (parsed.data.operation === "revoke-other-sessions") {
    const currentSessionHash = await getCurrentSessionTokenHash();
    if (!currentSessionHash) {
      return { message: "ERR_PERMISSION_DENIED" };
    }
    const result = await withTransaction(async (client) => {
      const deleted = await client.query(
        "DELETE FROM sessions WHERE token_hash <> $1",
        [currentSessionHash],
      );
      await writeAuditEntry(client, {
        actorId: actor.id,
        actorName: actor.displayName,
        action: "developer.other_sessions_revoked",
        metadata: { count: deleted.rowCount ?? 0 },
      });
      return deleted.rowCount ?? 0;
    });
    revalidatePath("/developer");
    return {
      message: "OK_DEVELOPER_OTHER_SESSIONS_REVOKED",
      details: { count: result },
    };
  }

  if (parsed.data.operation === "send-test-push") {
    const { getT } = await import("../../src/i18n/getT");
    const t = getT(parsed.data.locale);
    try {
      const result = await sendTestPushToUser(actor.id, {
        title: t("developer.push.testTitle"),
        body: t("developer.push.testBody"),
      });
      await withTransaction(async (client) => {
        await writeAuditEntry(client, {
          actorId: actor.id,
          actorName: actor.displayName,
          action: "developer.test_push_sent",
          targetId: actor.id,
          targetName: actor.displayName,
          metadata: {
            attempted: result.attempted,
            delivered: result.delivered,
            failed: result.failed,
            removed: result.removed,
          },
        });
      });
      revalidatePath("/developer");
      return {
        message:
          result.attempted === 0
            ? "ERR_DEVELOPER_NO_PUSH_SUBSCRIPTIONS"
            : "OK_DEVELOPER_TEST_PUSH_SENT",
        details: {
          delivered: result.delivered,
          failed: result.failed,
          removed: result.removed,
        },
      };
    } catch {
      console.error("Developer test push action failed.");
      await withTransaction(async (client) => {
        await writeAuditEntry(client, {
          actorId: actor.id,
          actorName: actor.displayName,
          action: "developer.test_push_failed",
          targetId: actor.id,
          targetName: actor.displayName,
          metadata: {
            attempted: 0,
            delivered: 0,
            failed: 1,
            removed: 0,
          },
        });
      });
      return { message: "ERR_DEVELOPER_PUSH_FAILED" };
    }
  }

  const maintenance = {
    "prune-dead-push": {
      sql: "DELETE FROM push_subscriptions WHERE dead_at IS NOT NULL",
      action: "developer.dead_push_pruned",
      message: "OK_DEVELOPER_DEAD_PUSH_PRUNED",
    },
    "purge-expired-sessions": {
      sql: "DELETE FROM sessions WHERE expires_at <= now()",
      action: "developer.expired_sessions_purged",
      message: "OK_DEVELOPER_SESSIONS_PURGED",
    },
    "purge-old-invites": {
      sql: `DELETE FROM invites
            WHERE expires_at <= now()
               OR used_at IS NOT NULL
               OR revoked_at IS NOT NULL`,
      action: "developer.old_invites_purged",
      message: "OK_DEVELOPER_INVITES_PURGED",
    },
  } as const;
  const operation = parsed.data.operation;
  const result = maintenance[operation];
  const deletedCount = await withTransaction(async (client) => {
    const deleted = await client.query(result.sql);
    await writeAuditEntry(client, {
      actorId: actor.id,
      actorName: actor.displayName,
      action: result.action,
      metadata: { count: deleted.rowCount ?? 0 },
    });
    return deleted.rowCount ?? 0;
  });
  revalidatePath("/developer");
  return { message: result.message, details: { count: deletedCount } };
};
