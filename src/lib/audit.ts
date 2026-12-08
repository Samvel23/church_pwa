import "server-only";

import type { PoolClient } from "pg";

interface AuditEntry {
  actorId: string | null;
  actorName: string;
  action: string;
  targetId?: string | null;
  targetName?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const containsRestrictedMetadataKey = (
  value: Record<string, unknown>,
): boolean =>
  Object.entries(value).some(([key, child]) => {
    if (/password|token|email|session/i.test(key)) {
      return true;
    }

    return (
      isRecord(child) && containsRestrictedMetadataKey(child)
    );
  });

export const writeAuditEntry = async (
  client: PoolClient,
  entry: AuditEntry,
): Promise<void> => {
  const metadata = entry.metadata ?? {};
  if (containsRestrictedMetadataKey(metadata)) {
    throw new Error("Restricted fields cannot be written to audit metadata.");
  }

  await client.query(
    `INSERT INTO audit_log
       (actor_id, actor_name, action, target_id, target_name, metadata)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      entry.actorId,
      entry.actorName,
      entry.action,
      entry.targetId ?? null,
      entry.targetName ?? null,
      JSON.stringify(metadata),
    ],
  );
};
