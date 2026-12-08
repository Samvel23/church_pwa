export type UserRole = "superadmin" | "admin" | "member";
export type AccountStatus = "pending" | "approved" | "disabled";

export interface PermissionActor {
  id: string;
  role: UserRole;
  approved: boolean;
  disabled: boolean;
}

export interface PermissionTarget {
  id: string;
  role: UserRole;
  status?: AccountStatus;
  createdBy?: string | null;
}

export type PermissionAction =
  | "view-team-data"
  | "manage-own-push"
  | "edit-own-name"
  | "manage-announcements"
  | "manage-schedule"
  | "create-member-invite"
  | "create-admin-invite"
  | "revoke-invite"
  | "review-pending-user"
  | "view-users"
  | "edit-user-name"
  | "change-user-role"
  | "disable-user"
  | "enable-user"
  | "remove-user"
  | "view-audit-log"
  | "developer-tools"
  | "developer:access";

export const roleRanks: Record<UserRole, number> = {
  member: 1,
  admin: 2,
  superadmin: 3,
};

export const isLastActiveSuperadmin = (activeSuperadminCount: number): boolean =>
  activeSuperadminCount <= 1;

const hasAdminRank = (actor: PermissionActor): boolean =>
  roleRanks[actor.role] >= roleRanks.admin;

const canActOnLowerRank = (
  actor: PermissionActor,
  target: PermissionTarget | undefined,
): boolean =>
  target !== undefined &&
  target.id !== actor.id &&
  roleRanks[target.role] < roleRanks[actor.role];

export const can = (
  actor: PermissionActor | null,
  action: PermissionAction,
  target?: PermissionTarget,
): boolean => {
  if (!actor || !actor.approved || actor.disabled) {
    return false;
  }

  switch (action) {
    case "view-team-data":
    case "manage-own-push":
      return true;
    case "edit-own-name":
      return target === undefined || target.id === actor.id;
    case "manage-announcements":
    case "manage-schedule":
    case "create-member-invite":
    case "view-users":
      return hasAdminRank(actor);
    case "create-admin-invite":
    case "view-audit-log":
    case "developer-tools":
    case "developer:access":
      return actor.role === "superadmin";
    case "revoke-invite":
      return (
        actor.role === "superadmin" ||
        (actor.role === "admin" &&
          target?.role === "member" &&
          target.createdBy === actor.id)
      );
    case "review-pending-user":
      return (
        hasAdminRank(actor) &&
        target?.status === "pending" &&
        target.role === "member" &&
        canActOnLowerRank(actor, target)
      );
    case "edit-user-name":
      return (
        target !== undefined &&
        (target.id === actor.id || canActOnLowerRank(actor, target))
      );
    case "change-user-role":
      return (
        actor.role === "superadmin" && canActOnLowerRank(actor, target)
      );
    case "disable-user":
    case "enable-user":
    case "remove-user":
      return hasAdminRank(actor) && canActOnLowerRank(actor, target);
  }
};
