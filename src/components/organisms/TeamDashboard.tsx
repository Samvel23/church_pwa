import { Button } from "../atoms/Button";
import { AnnouncementCard } from "../molecules/AnnouncementCard";
import { PushToggle } from "../molecules/PushToggle";
import { ScheduleRow } from "../molecules/ScheduleRow";
import { AnnouncementForm } from "./AnnouncementForm";
import { AdminPanel } from "./AdminPanel";
import { ScheduleForm } from "./ScheduleForm";
import { logoutAction } from "../../lib/actions";
import type {
  Announcement,
  ApprovedUserOption,
  ProgramItem,
  PublicUser,
} from "../../types/domain";
import styles from "./TeamDashboard.module.scss";

interface TeamDashboardProps {
  user: PublicUser;
  announcements: Announcement[];
  programItems: ProgramItem[];
  approvedUsers: ApprovedUserOption[];
  adminUsers?: PublicUser[];
  minDate: string;
}

export const TeamDashboard = ({
  user,
  announcements,
  programItems,
  approvedUsers,
  adminUsers,
  minDate,
}: TeamDashboardProps) => (
  <div className={styles.dashboard}>
    <header className={styles.header}>
      <div>
        <p className={styles.eyebrow}>Church Program Team</p>
        <h1>Welcome, {user.name}</h1>
      </div>
      <div className={styles.headerActions}>
        <PushToggle />
        <form action={logoutAction}>
          <Button type="submit" variant="secondary">
            Sign out
          </Button>
        </form>
      </div>
    </header>

    <section className={styles.section} aria-labelledby="announcements-heading">
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.eyebrow}>Team updates</p>
          <h2 id="announcements-heading">Announcements</h2>
        </div>
      </div>
      <AnnouncementForm />
      <div className={styles.list}>
        {announcements.length === 0 ? (
          <p className={styles.empty}>No announcements yet.</p>
        ) : (
          announcements.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              canDelete={
                user.role === "admin" || announcement.authorId === user.id
              }
            />
          ))
        )}
      </div>
    </section>

    <section className={styles.section} aria-labelledby="schedule-heading">
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.eyebrow}>Shared planning</p>
          <h2 id="schedule-heading">Program schedule</h2>
        </div>
      </div>
      <ScheduleForm users={approvedUsers} minDate={minDate} />
      <div className={styles.list}>
        {programItems.length === 0 ? (
          <p className={styles.empty}>No upcoming services or events.</p>
        ) : (
          programItems.map((item) => (
            <ScheduleRow
              key={item.id}
              item={item}
              users={approvedUsers}
              minDate={minDate}
            />
          ))
        )}
      </div>
    </section>

    {user.role === "admin" && adminUsers && (
      <section className={styles.section}>
        <AdminPanel currentUserId={user.id} users={adminUsers} />
      </section>
    )}
  </div>
);
