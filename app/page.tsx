import { Suspense } from "react";
import { PendingApproval } from "../src/components/molecules/PendingApproval";
import { AuthForm } from "../src/components/organisms/AuthForm";
import { TeamDashboard } from "../src/components/organisms/TeamDashboard";
import { TeamTemplate } from "../src/components/templates/TeamTemplate";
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

const Home = () => (
  <Suspense
    fallback={
      <TeamTemplate>
        <p role="status">Loading your account...</p>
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
