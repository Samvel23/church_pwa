import { Suspense } from "react";
import type { Metadata } from "next";
import { PendingApproval } from "@/components/molecules/PendingApproval";
import { AuthForm } from "@/components/organisms/AuthForm";
import { TeamDashboard } from "@/components/organisms/TeamDashboard";
import { TeamTemplate } from "@/components/templates/TeamTemplate";
import { LoadingStatus } from "@/components/templates/TeamTemplate/LoadingStatus";
import { getLocale } from "../src/i18n/getLocale";
import { getT } from "../src/i18n/getT";
import {
  getCurrentUser,
  requireApprovedUser,
  toPublicUser,
} from "../src/lib/auth";
import {
  listAnnouncements,
  listApprovedUsers,
  listInvitesForAdmin,
  listProgramItems,
  listUsersForAdmin,
} from "../src/lib/program";
import { can, type PermissionActor } from "../src/lib/permissions";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = getT(await getLocale());

  return {
    title: t("app.title"),
    description: t("app.description"),
    appleWebApp: {
      capable: true,
      title: t("app.title"),
      statusBarStyle: "default",
    },
  };
};

const Home = () => (
  <Suspense
    fallback={
      <TeamTemplate>
        <LoadingStatus />
      </TeamTemplate>
    }
  >
    <AccountView />
  </Suspense>
);

const AccountView = async () => {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <TeamTemplate>
        <AuthForm />
      </TeamTemplate>
    );
  }
  if (!user.approved || user.disabled) {
    return (
      <TeamTemplate>
        <PendingApproval
          name={user.displayName}
          disabled={user.disabled}
        />
      </TeamTemplate>
    );
  }

  const approvedUser = await requireApprovedUser();
  const [announcements, programItems, approvedUsers] = await Promise.all([
    listAnnouncements(),
    listProgramItems(),
    listApprovedUsers(),
  ]);
  const permissionActor: PermissionActor = {
    id: approvedUser.id,
    role: approvedUser.role,
    approved: approvedUser.approved,
    disabled: approvedUser.disabled,
  };
  const adminUsers = can(permissionActor, "view-users")
    ? await listUsersForAdmin()
    : undefined;
  const adminInvites = can(permissionActor, "create-member-invite")
    ? await listInvitesForAdmin()
    : undefined;

  return (
    <TeamTemplate>
      <TeamDashboard
        user={toPublicUser(approvedUser)}
        announcements={announcements}
        programItems={programItems}
        approvedUsers={approvedUsers}
        adminUsers={adminUsers}
        adminInvites={adminInvites}
        minDate={new Date().toISOString().slice(0, 10)}
      />
    </TeamTemplate>
  );
};

export default Home;
