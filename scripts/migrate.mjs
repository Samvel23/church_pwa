import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { Client } from "pg";

const { loadEnvConfig } = createRequire(import.meta.url)("@next/env");
loadEnvConfig(process.cwd());

const migrationPattern = /^\d{4}_[a-z0-9_-]+\.sql$/;
const lockKey = "819370152615019";
const migrationsDirectory = resolve(process.cwd(), "db/migrations");
const client = new Client({ connectionString: process.env.DATABASE_URL });

const checksum = (content) =>
  createHash("sha256").update(content).digest("hex");

const run = async () => {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be configured before migrating.");
  }

  await client.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      checksum TEXT NOT NULL CHECK (checksum ~ '^[a-f0-9]{64}$'),
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await client.query("SELECT pg_advisory_lock($1::bigint)", [lockKey]);

  try {
    const files = (await readdir(migrationsDirectory))
      .filter((file) => migrationPattern.test(file))
      .sort();
    if (files.length === 0) {
      throw new Error("No database migration files were found.");
    }

    const applied = await client.query(
      "SELECT id, checksum FROM schema_migrations",
    );
    const appliedChecksums = new Map(
      applied.rows.map((row) => [row.id, row.checksum]),
    );
    const migrationIds = new Set(files);
    const pending = [];

    for (const id of appliedChecksums.keys()) {
      if (!migrationIds.has(id)) {
        throw new Error(`Applied migration file is missing: ${id}`);
      }
    }

    for (const id of files) {
      const content = await readFile(resolve(migrationsDirectory, id), "utf8");
      const fileChecksum = checksum(content);
      const previousChecksum = appliedChecksums.get(id);

      if (previousChecksum && previousChecksum !== fileChecksum) {
        throw new Error(`Applied migration checksum changed: ${id}`);
      }

      if (!previousChecksum) {
        pending.push({ id, content, checksum: fileChecksum });
      }
    }

    for (const migration of pending) {
      await client.query("BEGIN");
      try {
        await client.query(migration.content);
        await client.query(
          "INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)",
          [migration.id, migration.checksum],
        );
        await client.query("COMMIT");
        console.info(`Applied ${migration.id}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    console.info(
      pending.length === 0
        ? "Database schema is up to date."
        : `Applied ${pending.length} migration(s).`,
    );
  } finally {
    await client.query("SELECT pg_advisory_unlock($1::bigint)", [lockKey]);
  }
};

try {
  await run();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Database migration failed.",
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
