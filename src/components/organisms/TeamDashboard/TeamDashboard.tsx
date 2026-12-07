"use client";

import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import { Button } from "../../atoms/Button";
import { AnnouncementCard } from "../../molecules/AnnouncementCard";
import { PushToggle } from "../../molecules/PushToggle";
import { ScheduleRow } from "../../molecules/ScheduleRow";
import { AnnouncementForm } from "../AnnouncementForm";
import { AdminPanel } from "../AdminPanel";
import { ScheduleForm } from "../ScheduleForm";
import { logoutAction } from "../../../lib/actions";
import type {
  Announcement,
  ApprovedUserOption,
  ProgramItem,
  PublicUser,
} from "../../../types/domain";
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
}: TeamDashboardProps) => {
  const { locale } = useLocale();
  const t = useT();

  return (
    <div className={styles.dashboard}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t("dashboard.eyebrow")}</p>
          <h1>
            {t("dashboard.welcome", { name: "" })}
            <span lang={getTextLocale(user.name, locale)}>{user.name}</span>
          </h1>
        </div>
        <div className={styles.headerActions}>
          <PushToggle />
          <form action={logoutAction}>
            <Button type="submit" variant="secondary">
              {t("common.signOut")}
            </Button>
          </form>
        </div>
      </header>

      <section
        className={styles.section}
        aria-labelledby="announcements-heading"
      >
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>{t("announcements.eyebrow")}</p>
            <h2 id="announcements-heading">{t("announcements.title")}</h2>
          </div>
        </div>
        <AnnouncementForm />
        <div className={styles.list}>
          {announcements.length === 0 ? (
            <p className={styles.empty}>{t("announcements.empty")}</p>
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
            <p className={styles.eyebrow}>{t("schedule.eyebrow")}</p>
            <h2 id="schedule-heading">{t("schedule.title")}</h2>
          </div>
        </div>
        <ScheduleForm users={approvedUsers} minDate={minDate} />
        <div className={styles.list}>
          {programItems.length === 0 ? (
            <p className={styles.empty}>{t("schedule.empty")}</p>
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
};
