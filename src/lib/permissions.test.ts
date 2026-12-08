import { describe, expect, it } from "vitest";
import {
  can,
  isLastActiveSuperadmin,
  roleRanks,
  type PermissionAction,
  type PermissionActor,
  type PermissionTarget,
  type UserRole,
} from "./permissions";

const roles: UserRole[] = ["member", "admin", "superadmin"];
const actions: PermissionAction[] = [
  "view-team-data",
  "manage-own-push",
  "edit-own-name",
  "manage-announcements",
  "manage-schedule",
  "create-member-invite",
  "create-admin-invite",
  "revoke-invite",
  "review-pending-user",
  "view-users",
  "change-user-role",
  "edit-user-name",
  "disable-user",
  "enable-user",
  "remove-user",
  "view-audit-log",
  "developer-tools",
  "developer:access",
];

const expectedByMatrix = (
  actorRole: UserRole,
  action: PermissionAction,
  targetRole: UserRole,
  actorId: string,
): boolean => {
  const isLowerRank = roleRanks[targetRole] < roleRanks[actorRole];
  const isAdmin = roleRanks[actorRole] >= roleRanks.admin;

  switch (action) {
    case "view-team-data":
    case "manage-own-push":
      return true;
    case "edit-own-name":
      return false;
    case "manage-announcements":
    case "manage-schedule":
    case "create-member-invite":
    case "view-users":
      return isAdmin;
    case "create-admin-invite":
    case "view-audit-log":
    case "developer-tools":
    case "developer:access":
      return actorRole === "superadmin";
    case "revoke-invite":
      return (
        actorRole === "superadmin" ||
        (actorRole === "admin" &&
          targetRole === "member" &&
          actorId === "actor")
      );
    case "review-pending-user":
      return isAdmin && targetRole === "member" && isLowerRank;
    case "change-user-role":
      return actorRole === "superadmin" && isLowerRank;
    case "edit-user-name":
      return isLowerRank;
    case "disable-user":
    case "enable-user":
    case "remove-user":
      return isAdmin && isLowerRank;
  }
};

const permissionCases = roles.flatMap((actorRole) =>
  actions.flatMap((action) =>
    roles.map((targetRole) => ({
      actorRole,
      action,
      targetRole,
    })),
  ),
);

describe("role permission matrix", () => {
  it.each(permissionCases)(
    "$actorRole $action against $targetRole",
    ({ actorRole, action, targetRole }) => {
      const actor: PermissionActor = {
        id: "actor",
        role: actorRole,
        approved: true,
        disabled: false,
      };
      const target: PermissionTarget = {
        id: "target",
        role: targetRole,
        status: action === "review-pending-user" ? "pending" : "approved",
        createdBy: actor.id,
      };

      expect(can(actor, action, target)).toBe(
        expectedByMatrix(actorRole, action, targetRole, actor.id),
      );
    },
  );

  it("allows name edits for self but not equal- or higher-rank users", () => {
    const actor: PermissionActor = {
      id: "actor",
      role: "admin",
      approved: true,
      disabled: false,
    };

    expect(can(actor, "edit-user-name", { id: actor.id, role: "admin" })).toBe(
      true,
    );
    expect(
      can(actor, "edit-user-name", { id: "other-admin", role: "admin" }),
    ).toBe(false);
    expect(
      can(actor, "edit-user-name", { id: "higher", role: "superadmin" }),
    ).toBe(false);
  });

  it("denies permissions to pending and disabled accounts", () => {
    const actor: PermissionActor = {
      id: "member",
      role: "superadmin",
      approved: false,
      disabled: false,
    };
    expect(can(actor, "view-team-data")).toBe(false);
    expect(can({ ...actor, approved: true, disabled: true }, "view-team-data"))
      .toBe(false);
  });

  it.each([
    [0, true],
    [1, true],
    [2, false],
  ])("recognizes the last active superadmin at count %i", (count, expected) => {
    expect(isLastActiveSuperadmin(count)).toBe(expected);
  });
});
