import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "pg";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { generateToken, hashToken } from "../src/lib/security";
import type { UserRole } from "../src/lib/permissions";

const mocks = vi.hoisted(() => ({ sessionToken: "" }));

vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ origin: "http://localhost", host: "localhost" }),
  cookies: async () => ({
    get: (name: string) =>
      mocks.sessionToken ? { name, value: mocks.sessionToken } : undefined,
    set: vi.fn(),
    delete: vi.fn(),
  }),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string): never => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  },
  notFound: (): never => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  },
}));

loadEnvConfig(process.cwd());
const testDatabaseUrl = process.env.DATABASE_URL_TEST;
if (!testDatabaseUrl) {
  console.info("Skipping database security tests: DATABASE_URL_TEST is not set.");
}

interface TestUser {
  id: string;
  email: string;
  sessionToken: string;
}

type AuthModule = typeof import("../src/lib/auth");
type ActionsModule = typeof import("../src/lib/actions");
type ProgramModule = typeof import("../src/lib/program");
type DeveloperModule = typeof import("../src/lib/developer");
type DeveloperActionsModule = typeof import("../app/developer/actions");

const databaseTests = testDatabaseUrl ? describe : describe.skip;

databaseTests("database-backed account security", () => {
  const runId = randomUUID();
  const testEmailPrefix = `role-test-${runId}-`;
  let database: Pool;
  let applicationPool: typeof import("../src/db/pool").pool;
  let auth: AuthModule;
  let actions: ActionsModule;
  let program: ProgramModule;
  let developer: DeveloperModule;
  let developerActions: DeveloperActionsModule;
  let member: TestUser;
  let pendingMember: TestUser;
  let admin: TestUser;
  let superadmin: TestUser;
  let adminTarget: TestUser;

  const createUser = async (
    suffix: string,
    role: UserRole,
    approved: boolean,
  ): Promise<TestUser> => {
    const email = `${testEmailPrefix}${suffix}@example.invalid`;
    const displayName = `${suffix} User`;
    const inserted = await database.query<{ id: string }>(
      `INSERT INTO users
         (email, name, display_name, password_hash, role, approved, disabled)
       VALUES ($1, $2, $2, 'integration-test-hash', $3, $4, FALSE)
       RETURNING id`,
      [email, displayName, role, approved],
    );
    const sessionToken = generateToken();
    await database.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + interval '1 day')`,
      [inserted.rows[0].id, hashToken(sessionToken)],
    );
    return { id: inserted.rows[0].id, email, sessionToken };
  };

  beforeAll(async () => {
    if (!testDatabaseUrl) {
      return;
    }

    process.env.DATABASE_URL = testDatabaseUrl;
    execFileSync(process.execPath, ["scripts/migrate.mjs"], {
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      stdio: "pipe",
    });
    database = new Pool({ connectionString: testDatabaseUrl });
    const applicationDatabase = await import("../src/db/pool");
    applicationPool = applicationDatabase.pool;
    [auth, actions, program] = await Promise.all([
      import("../src/lib/auth"),
      import("../src/lib/actions"),
      import("../src/lib/program"),
    ]);
    developer = await import("../src/lib/developer");
    developerActions = await import("../app/developer/actions");

    member = await createUser("member", "member", true);
    pendingMember = await createUser("pending", "member", false);
    admin = await createUser("admin", "admin", true);
    superadmin = await createUser("superadmin", "superadmin", true);
    adminTarget = await createUser("admin-target", "admin", true);
  });

  afterAll(async () => {
    if (!testDatabaseUrl) {
      return;
    }

    const cleanupDatabase = new Pool({ connectionString: testDatabaseUrl });
    const seeded = await cleanupDatabase.query<{ id: string }>(
      "SELECT id FROM users WHERE email LIKE $1",
      [`${testEmailPrefix}%`],
    );
    const userIds = seeded.rows.map((row) => row.id);
    if (userIds.length > 0) {
      await cleanupDatabase.query(
        `DELETE FROM audit_log
         WHERE actor_id = ANY($1::uuid[]) OR target_id = ANY($1::uuid[])`,
        [userIds],
      );
      await cleanupDatabase.query(
        "DELETE FROM users WHERE id = ANY($1::uuid[])",
        [userIds],
      );
    }
    await cleanupDatabase.end();
    await applicationPool?.end();
    await database?.end();
  });

  it("requires a display name for registration", async () => {
    const formData = new FormData();
    formData.set("email", `${testEmailPrefix}missing-name@example.invalid`);
    formData.set("password", "test-password-long-enough");

    const result = await actions.registerAction({ message: "" }, formData);

    expect(result.message).toBe("ERR_INVALID_REGISTRATION");
  });

  it("does not load team data for a pending account", async () => {
    mocks.sessionToken = pendingMember.sessionToken;

    await expect(program.listAnnouncements()).rejects.toThrow(
      "NEXT_REDIRECT:/",
    );
  });

  it("returns no email in the member session or public user DTO", async () => {
    mocks.sessionToken = member.sessionToken;
    const currentUser = await auth.getCurrentUser();

    expect(currentUser).not.toBeNull();
    expect(currentUser).not.toHaveProperty("email");
    if (!currentUser) {
      throw new Error("Expected the seeded member session to be valid.");
    }

    const publicUser = auth.toPublicUser(currentUser);
    expect(Object.keys(publicUser).sort()).toEqual([
      "displayName",
      "id",
      "role",
    ]);
  });

  it("blocks admins from creating admin invites and changing roles", async () => {
    mocks.sessionToken = admin.sessionToken;
    const inviteForm = new FormData();
    inviteForm.set("role", "admin");
    inviteForm.set("expiresInHours", "168");

    const inviteResult = await actions.generateInviteAction(
      { message: "" },
      inviteForm,
    );
    expect(inviteResult.message).toBe("ERR_PERMISSION_DENIED");

    const roleForm = new FormData();
    roleForm.set("userId", member.id);
    roleForm.set("role", "admin");
    const roleResult = await actions.changeUserRoleAction(
      { message: "" },
      roleForm,
    );
    expect(roleResult.message).toBe("ERR_PERMISSION_DENIED");

    const unchanged = await database.query<{ role: string }>(
      "SELECT role FROM users WHERE id = $1",
      [member.id],
    );
    expect(unchanged.rows[0].role).toBe("member");
  });

  it("deletes a demoted user's sessions in the same role-change action", async () => {
    mocks.sessionToken = superadmin.sessionToken;
    const formData = new FormData();
    formData.set("userId", adminTarget.id);
    formData.set("role", "member");

    const result = await actions.changeUserRoleAction(
      { message: "" },
      formData,
    );
    expect(result.message).toBe("OK_ROLE_UPDATED");

    const sessions = await database.query<{ count: string }>(
      "SELECT count(*) FROM sessions WHERE user_id = $1",
      [adminTarget.id],
    );
    expect(Number(sessions.rows[0].count)).toBe(0);
  });

  it("does not allow an admin to disable a superadmin", async () => {
    const activeSuperadmins = await database.query<{ count: string }>(
      `SELECT count(*) FROM users
       WHERE role = 'superadmin' AND approved = TRUE AND disabled = FALSE`,
    );
    mocks.sessionToken = admin.sessionToken;
    const formData = new FormData();
    formData.set("userId", superadmin.id);
    formData.set("disabled", "true");

    const result = await actions.setUserDisabledAction(
      { message: "" },
      formData,
    );
    expect(result.message).toBe(
      Number(activeSuperadmins.rows[0].count) === 1
        ? "ERR_LAST_SUPERADMIN"
        : "ERR_PERMISSION_DENIED",
    );

    const account = await database.query<{ disabled: boolean }>(
      "SELECT disabled FROM users WHERE id = $1",
      [superadmin.id],
    );
    expect(account.rows[0].disabled).toBe(false);
  });

  it.each([
    ["unauthenticated", ""],
    ["member", "member"],
    ["admin", "admin"],
  ])("returns 404 for developer access by %s", async (_label, account) => {
    mocks.sessionToken =
      account === "member"
        ? member.sessionToken
        : account === "admin"
          ? admin.sessionToken
          : "";

    await expect(developer.getDeveloperOverview("en")).rejects.toThrow(
      "NEXT_HTTP_ERROR_FALLBACK;404",
    );

    const formData = new FormData();
    formData.set("operation", "purge-expired-sessions");
    formData.set("locale", "en");
    await expect(
      developerActions.developerAction({ message: "" }, formData),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("allows superadmin diagnostics without returning emails or environment values", async () => {
    mocks.sessionToken = superadmin.sessionToken;
    const overview = await developer.getDeveloperOverview("en");
    const audit = await developer.getDeveloperAuditPage({}, "en");
    const serialized = JSON.stringify({ overview, audit });

    expect(overview.databaseConnected).toBe(true);
    expect(overview.environment.every(({ isSet }) => typeof isSet === "boolean"))
      .toBe(true);
    expect(serialized).not.toMatch(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
    for (const name of [
      "DATABASE_URL",
      "VAPID_PRIVATE_KEY",
      "VAPID_SUBJECT",
      "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
    ]) {
      const value = process.env[name];
      if (value) {
        expect(serialized).not.toContain(value);
      }
    }

    const formData = new FormData();
    formData.set("operation", "purge-expired-sessions");
    formData.set("locale", "en");
    const result = await developerActions.developerAction(
      { message: "" },
      formData,
    );
    expect(result.message).toBe("OK_DEVELOPER_SESSIONS_PURGED");

    const auditEntry = await database.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM audit_log
       WHERE actor_id = $1 AND action = 'developer.expired_sessions_purged'`,
      [superadmin.id],
    );
    expect(Number(auditEntry.rows[0].count)).toBe(1);
  });

  it("ends other sessions but preserves the current superadmin session", async () => {
    mocks.sessionToken = superadmin.sessionToken;
    const extraSuperadminToken = generateToken();
    await database.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + interval '1 day')`,
      [superadmin.id, hashToken(extraSuperadminToken)],
    );

    const formData = new FormData();
    formData.set("operation", "revoke-other-sessions");
    formData.set("locale", "en");
    const result = await developerActions.developerAction(
      { message: "" },
      formData,
    );
    expect(result.message).toBe("OK_DEVELOPER_OTHER_SESSIONS_REVOKED");

    const sessions = await database.query<{ tokenHash: string }>(
      `SELECT token_hash AS "tokenHash" FROM sessions
       WHERE user_id = $1`,
      [superadmin.id],
    );
    expect(sessions.rows.map(({ tokenHash }) => tokenHash)).toEqual([
      hashToken(superadmin.sessionToken),
    ]);
  });
});
