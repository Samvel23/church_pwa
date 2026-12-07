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
} from "../src/lib/auth";
import {
  listAnnouncements,
  listApprovedUsers,
  listProgramItems,
  listUsersForAdmin,
} from "../src/lib/program";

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
  if (!user.approved) {
    return (
      <TeamTemplate>
        <PendingApproval name={user.name} />
      </TeamTemplate>
    );
  }

  const approvedUser = await requireApprovedUser();
  const [announcements, programItems, approvedUsers] = await Promise.all([
    listAnnouncements(),
    listProgramItems(),
    listApprovedUsers(),
  ]);
  const adminUsers =
    approvedUser.role === "admin" ? await listUsersForAdmin() : undefined;

  return (
    <TeamTemplate>
      <TeamDashboard
        user={approvedUser}
        announcements={announcements}
        programItems={programItems}
        approvedUsers={approvedUsers}
        adminUsers={adminUsers}
        minDate={new Date().toISOString().slice(0, 10)}
      />
    </TeamTemplate>
  );
};

export default Home;
