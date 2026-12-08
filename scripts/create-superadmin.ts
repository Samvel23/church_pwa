import { createRequire } from "node:module";
import { Pool, type QueryResultRow } from "pg";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { z } from "zod";
import { displayNameSchema } from "../src/lib/display-name.ts";
import { hashPassword } from "../src/lib/password.ts";

const { loadEnvConfig } = createRequire(import.meta.url)(
  "@next/env",
) as typeof import("@next/env");
loadEnvConfig(process.cwd());

interface ExistingUser extends QueryResultRow {
  id: string;
  displayName: string;
  role: string;
}

const emailSchema = z.string().trim().toLowerCase().email().max(320);
const passwordSchema = z.string().min(12).max(128);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const terminal = createInterface({ input: stdin, output: stdout });

const input = async (
  label: string,
  environmentValue: string | undefined,
): Promise<string> => {
  if (environmentValue) {
    return environmentValue;
  }
  if (!stdin.isTTY) {
    throw new Error(`${label} must be provided through its environment variable.`);
  }

  return terminal.question(`${label}: `);
};

const readSecret = async (): Promise<string> => {
  if (!stdin.isTTY) {
    throw new Error("SUPERADMIN_PASSWORD is required when stdin is not a terminal.");
  }

  terminal.close();
  stdout.write("Superadmin password: ");
  stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  stdin.resume();

  return new Promise((resolve, reject) => {
    let password = "";
    const restoreTerminal = (): void => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };
    const onData = (chunk: string): void => {
      for (const character of chunk) {
        if (character === "\u0003") {
          restoreTerminal();
          reject(new Error("Password entry was cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          restoreTerminal();
          resolve(password);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          password = password.slice(0, -1);
        } else {
          password += character;
        }
      }
    };

    stdin.on("data", onData);
  });
};

const run = async (): Promise<void> => {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be configured before provisioning.");
  }

  const displayNameInput = await input("Superadmin name", process.env.SUPERADMIN_NAME);
  const emailInput = await input("Superadmin email", process.env.SUPERADMIN_EMAIL);
  const displayName = displayNameSchema.parse(displayNameInput);
  const email = emailSchema.parse(emailInput);

  const existingResult = await pool.query<ExistingUser>(
    `SELECT id, display_name AS "displayName", role
     FROM users
     WHERE email = $1`,
    [email],
  );
  const existing = existingResult.rows[0];

  if (existing) {
    const confirmation =
      process.env.SUPERADMIN_CONFIRM_PROMOTION ??
      (stdin.isTTY
        ? await terminal.question(
            `Promote the existing account to superadmin? Type "${email}" to confirm: `,
          )
        : "");
    if (confirmation !== email) {
      throw new Error("Promotion was not confirmed.");
    }
  }

  const passwordInput =
    process.env.SUPERADMIN_PASSWORD ?? (await readSecret());
  const password = passwordSchema.parse(passwordInput);
  const passwordHash = await hashPassword(password);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [
      "819370152615020",
    ]);

    const currentResult = await client.query<ExistingUser>(
      `SELECT id, display_name AS "displayName", role
       FROM users
       WHERE email = $1
       FOR UPDATE`,
      [email],
    );
    const current = currentResult.rows[0];
    if (current && !existing) {
      throw new Error("An account with this email appeared during provisioning.");
    }
    if (!current && existing) {
      throw new Error("The account selected for promotion no longer exists.");
    }

    let userId: string;
    let previousName: string | null = null;
    if (current) {
      previousName = current.displayName;
      userId = current.id;
      await client.query(
        `UPDATE users
         SET name = $2, display_name = $2, password_hash = $3,
             role = 'superadmin', approved = TRUE, disabled = FALSE
         WHERE id = $1`,
        [userId, displayName, passwordHash],
      );
    } else {
      const created = await client.query<{ id: string }>(
        `INSERT INTO users
           (email, name, display_name, password_hash, role, approved, disabled)
         VALUES ($1, $2, $2, $3, 'superadmin', TRUE, FALSE)
         RETURNING id`,
        [email, displayName, passwordHash],
      );
      userId = created.rows[0].id;
    }

    await client.query(
      `INSERT INTO audit_log
         (actor_name, action, target_id, target_name, metadata)
       VALUES ('CLI', 'user.superadmin_provisioned', $1, $2, $3::jsonb)`,
      [
        userId,
        displayName,
        JSON.stringify({
          created: current === undefined,
          previousName,
        }),
      ],
    );
    await client.query("COMMIT");
    console.info(
      current ? "Existing account promoted to superadmin." : "Superadmin created.",
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

try {
  await run();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Superadmin provisioning failed.",
  );
  process.exitCode = 1;
} finally {
  terminal.close();
  await pool.end();
}
