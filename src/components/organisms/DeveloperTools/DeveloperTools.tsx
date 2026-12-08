"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "../../atoms/Button";
import { useLocale, useT } from "../../../i18n/LocaleProvider";
import { formatCount, formatDateTime } from "../../../i18n/format";
import { getLocalizedMessage } from "../../../i18n/getMessage";
import type { FormActionState } from "../../../types/auth";
import type {
  DeveloperAuditPage,
  DeveloperOverview,
} from "../../../lib/developer";
import { developerAction } from "../../../../app/developer/actions";
import styles from "./DeveloperTools.module.scss";

type Operation =
  | "revoke-user-sessions"
  | "revoke-other-sessions"
  | "send-test-push"
  | "prune-dead-push"
  | "purge-expired-sessions"
  | "purge-old-invites";

interface ActionFormProps {
  operation: Operation;
  label: string;
  confirmation?: string;
  targetId?: string;
  variant?: "primary" | "secondary" | "danger";
}

const initialState: FormActionState = { message: "" };

const ActionForm = ({
  operation,
  label,
  confirmation,
  targetId,
  variant = "secondary",
}: ActionFormProps) => {
  const { locale } = useLocale();
  const t = useT();
  const [state, submit, pending] = useActionState(
    developerAction,
    initialState,
  );
  const [confirming, setConfirming] = useState(false);
  const message = getLocalizedMessage(state.message, t);

  const countText =
    state.details?.count === undefined
      ? ""
      : formatCount(state.details.count, locale, {
          one: t("developer.result.affected.one"),
          other: t("developer.result.affected.other"),
        });

  return (
    <form
      className={styles["action-form"]}
      action={submit}
      onSubmit={() => setConfirming(false)}
    >
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="locale" value={locale} />
      {targetId && <input type="hidden" name="targetId" value={targetId} />}
      {confirmation && !confirming ? (
        <Button
          type="button"
          variant={variant}
          disabled={pending}
          onClick={() => setConfirming(true)}
        >
          {label}
        </Button>
      ) : (
        <div className={styles["action-controls"]}>
          {confirming && confirmation && (
            <p className={styles.confirmation}>{confirmation}</p>
          )}
          <Button
            type="submit"
            variant={confirming ? "danger" : variant}
            disabled={pending}
          >
            {pending ? t("developer.working") : confirming ? t("developer.confirm") : label}
          </Button>
          {confirming && (
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              {t("developer.cancel")}
            </Button>
          )}
        </div>
      )}
      {message.text && (
        <div
          className={styles.feedback}
          role={message.severity === "error" ? "alert" : "status"}
          aria-live={message.severity === "error" ? "assertive" : "polite"}
        >
          <p>{message.text}</p>
          {countText && <p>{countText}</p>}
          {state.details?.delivered !== undefined && (
            <ul>
              <li>
                {formatCount(state.details.delivered, locale, {
                  one: t("developer.result.delivered.one"),
                  other: t("developer.result.delivered.other"),
                })}
              </li>
              <li>
                {formatCount(state.details.failed ?? 0, locale, {
                  one: t("developer.result.failed.one"),
                  other: t("developer.result.failed.other"),
                })}
              </li>
              <li>
                {formatCount(state.details.removed ?? 0, locale, {
                  one: t("developer.result.removed.one"),
                  other: t("developer.result.removed.other"),
                })}
              </li>
            </ul>
          )}
        </div>
      )}
    </form>
  );
};

interface DeveloperToolsProps {
  overview: DeveloperOverview;
  audit: DeveloperAuditPage;
  auditOptions: Array<{ value: string; label: string }>;
}

export const DeveloperTools = ({
  overview,
  audit,
  auditOptions,
}: DeveloperToolsProps) => {
  const { locale } = useLocale();
  const t = useT();
  const formatNumber = (value: number): string =>
    new Intl.NumberFormat(locale === "hy" ? "hy-AM" : "en-GB").format(value);

  const systemDetails = [
    [t("developer.system.appVersion"), overview.appVersion],
    [t("developer.system.gitSha"), overview.gitSha || t("developer.system.unknown")],
    [t("developer.system.buildTime"), overview.buildTime || t("developer.system.unknown")],
    [t("developer.system.nodeVersion"), overview.nodeVersion],
    [t("developer.system.serverTime"), formatDateTime(overview.serverTime, locale)],
    [t("developer.system.timeZone"), overview.timeZone],
    [
      t("developer.system.https"),
      t(
        overview.requestOverHttps
          ? "developer.system.secureYes"
          : "developer.system.secureNo",
      ),
    ],
    [
      t("developer.system.database"),
      t(
        overview.databaseConnected
          ? "developer.system.databaseConnected"
          : "developer.system.databaseDisconnected",
      ),
    ],
    [
      t("developer.system.databaseResponse"),
      overview.databaseResponseMs === null
        ? t("developer.system.unknown")
        : `${formatNumber(overview.databaseResponseMs)} ms`,
    ],
    [
      t("developer.system.migrationsPending"),
      overview.pendingMigrations === null
        ? t("developer.system.unknown")
        : formatNumber(overview.pendingMigrations),
    ],
  ] as const;

  return (
    <div className={styles.page}>
      <header className={styles["page-header"]}>
        <div>
          <h1>{t("developer.title")}</h1>
          <p>{t("developer.description")}</p>
        </div>
        <nav aria-label={t("developer.navigation")}>
          <Link href="/">{t("developer.backToTeam")}</Link>
          <Link href="/#admin-heading">{t("developer.users.openAdminPanel")}</Link>
        </nav>
      </header>

      <section className={styles.section} aria-labelledby="developer-system">
        <h2 id="developer-system">{t("developer.system.title")}</h2>
        <dl className={styles["detail-grid"]}>
          {systemDetails.map(([label, value]) => (
            <div className={styles.detail} key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className={styles.subsection}>
          <h3>{t("developer.system.migrationsApplied")}</h3>
          {overview.appliedMigrations.length ? (
            <ul className={styles["migration-list"]}>
              {overview.appliedMigrations.map((migration) => (
                <li key={migration}>
                  <code>{migration}</code>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t("developer.system.migrationsUnavailable")}</p>
          )}
        </div>
        <div className={styles.subsection}>
          <h3>{t("developer.system.environment")}</h3>
          <ul className={styles["environment-list"]}>
            {overview.environment.map(({ name, isSet }) => (
              <li key={name}>
                <code>{name}</code>
                <span>{t(isSet ? "developer.system.set" : "developer.system.missing")}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="developer-users">
        <h2 id="developer-users">{t("developer.users.title")}</h2>
        <div className={styles["stat-grid"]}>
          <div className={styles["stat-card"]}>
            <h3>{t("developer.users.byRole")}</h3>
            <dl>
              {(["superadmin", "admin", "member"] as const).map((role) => (
                <div key={role}>
                  <dt>{t(`role.${role}`)}</dt>
                  <dd>{formatNumber(overview.roleCounts[role])}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={styles["stat-card"]}>
            <h3>{t("developer.users.byStatus")}</h3>
            <dl>
              {(["approved", "pending", "disabled"] as const).map((status) => (
                <div key={status}>
                  <dt>{t(`admin.status.${status}`)}</dt>
                  <dd>{formatNumber(overview.statusCounts[status])}</dd>
                </div>
              ))}
              <div>
                <dt>{t("developer.users.activeSessions")}</dt>
                <dd>{formatNumber(overview.activeSessions)}</dd>
              </div>
            </dl>
          </div>
        </div>
        {overview.users.length === 0 ? (
          <p>{t("developer.users.noUsers")}</p>
        ) : (
          <div className={styles["table-wrap"]}>
            <table className={styles["user-table"]}>
              <thead>
                <tr>
                  <th scope="col">{t("developer.users.account")}</th>
                  <th scope="col">{t("developer.users.role")}</th>
                  <th scope="col">{t("developer.users.status")}</th>
                  <th scope="col">{t("developer.users.sessions")}</th>
                  <th scope="col">{t("developer.users.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {overview.users.map((user) => (
                  <tr key={user.id}>
                    <td data-label={t("developer.users.account")}>{user.displayName}</td>
                    <td data-label={t("developer.users.role")}>{t(`role.${user.role}`)}</td>
                    <td data-label={t("developer.users.status")}>{t(`admin.status.${user.status}`)}</td>
                    <td data-label={t("developer.users.sessions")}>{formatNumber(user.activeSessions)}</td>
                    <td data-label={t("developer.users.actions")}>
                      {user.id === overview.currentUserId ? (
                        t("developer.users.currentAccount")
                      ) : (
                        <ActionForm
                          operation="revoke-user-sessions"
                          targetId={user.id}
                          label={t("developer.users.signOutEverywhere")}
                          confirmation={t("developer.users.confirmSignOut")}
                          variant="danger"
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>{t("developer.users.roleManagement")}</p>
        <ActionForm
          operation="revoke-other-sessions"
          label={t("developer.users.signOutAllOthers")}
          confirmation={t("developer.users.confirmSignOutOthers")}
          variant="danger"
        />
      </section>

      <section className={styles.section} aria-labelledby="developer-push">
        <h2 id="developer-push">{t("developer.push.title")}</h2>
        <dl className={styles["detail-grid"]}>
          <div className={styles.detail}>
            <dt>{t("developer.push.activeTotal")}</dt>
            <dd>{formatNumber(overview.pushTotals.active)}</dd>
          </div>
          <div className={styles.detail}>
            <dt>{t("developer.push.deadTotal")}</dt>
            <dd>{formatNumber(overview.pushTotals.dead)}</dd>
          </div>
        </dl>
        <ActionForm
          operation="send-test-push"
          label={t("developer.push.sendTest")}
          variant="primary"
        />
        <div className={styles.detail}>
          <strong>{t("developer.push.latestTest")}</strong>
          {overview.mostRecentPushTest ? (
            <>
              <p>{formatDateTime(overview.mostRecentPushTest.createdAt, locale)}</p>
              <ul>
                <li>
                  {formatCount(overview.mostRecentPushTest.delivered, locale, {
                    one: t("developer.result.delivered.one"),
                    other: t("developer.result.delivered.other"),
                  })}
                </li>
                <li>
                  {formatCount(overview.mostRecentPushTest.failed, locale, {
                    one: t("developer.result.failed.one"),
                    other: t("developer.result.failed.other"),
                  })}
                </li>
                <li>
                  {formatCount(overview.mostRecentPushTest.removed, locale, {
                    one: t("developer.result.removed.one"),
                    other: t("developer.result.removed.other"),
                  })}
                </li>
              </ul>
            </>
          ) : (
            <p>{t("developer.push.noRecentTest")}</p>
          )}
        </div>
        <div className={styles.subsection}>
          <h3>{t("developer.push.byUser")}</h3>
          <p>{t("developer.push.expiredNote")}</p>
          {overview.pushUsers.length === 0 ? (
            <p>{t("developer.push.noUsers")}</p>
          ) : (
            <ul className={styles["push-list"]}>
              {overview.pushUsers.map((user) => (
                <li key={user.id}>
                  <strong>{user.displayName}</strong>
                  <span>{t("developer.push.active")}: {formatNumber(user.active)}</span>
                  <span>{t("developer.push.dead")}: {formatNumber(user.dead)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ActionForm
          operation="prune-dead-push"
          label={t("developer.push.prune")}
          confirmation={t("developer.push.confirmPrune")}
          variant="danger"
        />
      </section>

      <section className={styles.section} aria-labelledby="developer-audit">
        <h2 id="developer-audit">{t("developer.audit.title")}</h2>
        <form className={styles.filters} method="get" action="/developer">
          <label>
            {t("developer.audit.actionFilter")}
            <select name="action" defaultValue={audit.filters.action}>
              <option value="">{t("developer.audit.allActions")}</option>
              {auditOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("developer.audit.actorFilter")}
            <input
              type="search"
              name="actor"
              maxLength={60}
              defaultValue={audit.filters.actor}
            />
          </label>
          <label>
            {t("developer.audit.from")}
            <input type="date" name="from" defaultValue={audit.filters.from} />
          </label>
          <label>
            {t("developer.audit.to")}
            <input type="date" name="to" defaultValue={audit.filters.to} />
          </label>
          <div className={styles["filter-actions"]}>
            <Button type="submit">{t("developer.audit.applyFilters")}</Button>
            <Link href="/developer">{t("developer.audit.clearFilters")}</Link>
          </div>
        </form>
        {audit.invalidFilters && (
          <p className={styles.error} role="alert">
            {t("developer.audit.invalidFilters")}
          </p>
        )}
        {audit.entries.length === 0 ? (
          <p>{t("developer.audit.empty")}</p>
        ) : (
          <div className={styles["table-wrap"]}>
            <table className={styles["audit-table"]}>
              <thead>
                <tr>
                  <th scope="col">{t("developer.audit.actor")}</th>
                  <th scope="col">{t("developer.audit.action")}</th>
                  <th scope="col">{t("developer.audit.target")}</th>
                  <th scope="col">{t("developer.audit.time")}</th>
                  <th scope="col">{t("developer.audit.details")}</th>
                </tr>
              </thead>
              <tbody>
                {audit.entries.map((entry) => (
                  <tr key={entry.id}>
                    <td data-label={t("developer.audit.actor")}>{entry.actorName}</td>
                    <td data-label={t("developer.audit.action")}>{entry.action}</td>
                    <td data-label={t("developer.audit.target")}>{entry.targetName ?? t("developer.audit.none")}</td>
                    <td data-label={t("developer.audit.time")}>{formatDateTime(entry.createdAt, locale)}</td>
                    <td data-label={t("developer.audit.details")}>{entry.metadataSummary || t("developer.audit.none")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {audit.nextCursor && (
          <Link
            className={styles["next-page"]}
            href={{
              pathname: "/developer",
              query: {
                action: audit.filters.action,
                actor: audit.filters.actor,
                from: audit.filters.from,
                to: audit.filters.to,
                cursor: audit.nextCursor,
              },
            }}
          >
            {t("developer.audit.nextPage")}
          </Link>
        )}
      </section>

      <section className={styles.section} aria-labelledby="developer-maintenance">
        <h2 id="developer-maintenance">{t("developer.maintenance.title")}</h2>
        <div className={styles["maintenance-actions"]}>
          <ActionForm
            operation="purge-expired-sessions"
            label={t("developer.maintenance.purgeSessions")}
            confirmation={t("developer.maintenance.confirmPurgeSessions")}
            variant="danger"
          />
          <ActionForm
            operation="purge-old-invites"
            label={t("developer.maintenance.purgeInvites")}
            confirmation={t("developer.maintenance.confirmPurgeInvites")}
            variant="danger"
          />
        </div>
      </section>
    </div>
  );
};
