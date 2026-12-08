"use client";

import Link from "next/link";
import { getTextLocale } from "../../../i18n/textLocale";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import { can, type PermissionActor } from "../../../lib/permissions";
import { Button } from "../../atoms/Button";
import { Badge } from "../../atoms/Badge";
import { AnnouncementCard } from "../../molecules/AnnouncementCard";
import { PushToggle } from "../../molecules/PushToggle";
import { ScheduleRow } from "../../molecules/ScheduleRow";
import { AnnouncementForm } from "../AnnouncementForm";
import { AdminPanel } from "../AdminPanel";
import { ScheduleForm } from "../ScheduleForm";
import { logoutAction } from "../../../lib/actions";
import type {
  Announcement,
  AdminInvite,
  AdminUser,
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
  adminUsers?: AdminUser[];
  adminInvites?: AdminInvite[];
  minDate: string;
}

export const TeamDashboard = ({
  user,
  announcements,
  programItems,
  approvedUsers,
  adminUsers,
  adminInvites,
  minDate,
}: TeamDashboardProps) => {
  const { locale } = useLocale();
  const t = useT();
  const permissionActor: PermissionActor = {
    id: user.id,
    role: user.role,
    approved: true,
    disabled: false,
  };
  const canManageAnnouncements = can(
    permissionActor,
    "manage-announcements",
  );
  const canManageSchedule = can(permissionActor, "manage-schedule");
  const roleLabel =
    user.role === "superadmin"
      ? t("role.superadmin")
      : user.role === "admin"
        ? t("role.admin")
        : t("role.member");

  return (
    <div className={styles.dashboard}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t("dashboard.eyebrow")}</p>
          <h1>
            {t("dashboard.welcome", { name: "" })}
            <span lang={getTextLocale(user.displayName, locale)}>
              {user.displayName}
            </span>
          </h1>
          <Badge>{roleLabel}</Badge>
        </div>
        <div className={styles.headerActions}>
          <Link className={styles.accountLink} href="/account">
            {t("common.account")}
          </Link>
          {can(permissionActor, "developer:access") && (
            <Link className={styles.accountLink} href="/developer">
              {t("developer.link")}
            </Link>
          )}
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
        {canManageAnnouncements && <AnnouncementForm />}
        <div className={styles.list}>
          {announcements.length === 0 ? (
            <p className={styles.empty}>{t("announcements.empty")}</p>
          ) : (
            announcements.map((announcement) => (
              <AnnouncementCard
                key={announcement.id}
                announcement={announcement}
                canManage={canManageAnnouncements}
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
        {canManageSchedule && (
          <ScheduleForm users={approvedUsers} minDate={minDate} />
        )}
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
                canManage={canManageSchedule}
              />
            ))
          )}
        </div>
      </section>

      {can(permissionActor, "view-users") && adminUsers && (
        <section className={styles.section}>
          <AdminPanel
            currentUser={permissionActor}
            users={adminUsers}
            invites={adminInvites ?? []}
          />
        </section>
      )}
    </div>
  );
};
