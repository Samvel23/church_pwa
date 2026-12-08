import "server-only";

import type { QueryResultRow } from "pg";
import {
  sendNotification,
  setVapidDetails,
  type PushSubscription as WebPushSubscription,
} from "web-push";
import { query } from "../db/pool";

interface SubscriptionRow extends QueryResultRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface PushResult {
  attempted: number;
  delivered: number;
  failed: number;
  removed: number;
}

interface AnnouncementNotification {
  title: string;
  body: string;
}

const getVapidConfiguration = (): {
  subject: string;
  publicKey: string;
  privateKey: string;
} => {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!subject || !publicKey || !privateKey) {
    throw new Error("Web Push VAPID configuration is incomplete.");
  }

  return { subject, publicKey, privateKey };
};

const getStatusCode = (error: unknown): number | undefined =>
  typeof error === "object" &&
  error !== null &&
  "statusCode" in error &&
  typeof error.statusCode === "number"
    ? error.statusCode
    : undefined;

export const sendAnnouncementPush = async ({
  title,
  body,
}: AnnouncementNotification): Promise<void> => {
  const vapid = getVapidConfiguration();
  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const result = await query<SubscriptionRow>(
    `SELECT subscriptions.id, subscriptions.endpoint,
            subscriptions.p256dh, subscriptions.auth
     FROM push_subscriptions AS subscriptions
     JOIN users ON users.id = subscriptions.user_id
     WHERE users.approved = TRUE AND users.disabled = FALSE
       AND subscriptions.dead_at IS NULL`,
    [],
  );

  const payload = JSON.stringify({
    title: title.slice(0, 100),
    body: body.slice(0, 300),
  });

  await Promise.all(
    result.rows.map(async (row) => {
      const subscription: WebPushSubscription = {
        endpoint: row.endpoint,
        keys: { p256dh: row.p256dh, auth: row.auth },
      };

      try {
        await sendNotification(subscription, payload, { TTL: 86_400 });
      } catch (error) {
        const statusCode = getStatusCode(error);
        if (statusCode === 404 || statusCode === 410) {
          await query(
            `UPDATE push_subscriptions
             SET dead_at = now()
             WHERE id = $1 AND dead_at IS NULL`,
            [row.id],
          );
          return;
        }

        console.error("Web Push delivery failed.", {
          statusCode: statusCode ?? "unknown",
        });
      }
    }),
  );
};

export const sendTestPushToUser = async (
  userId: string,
  notification: AnnouncementNotification,
): Promise<PushResult> => {
  const vapid = getVapidConfiguration();
  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const result = await query<SubscriptionRow>(
    `SELECT id, endpoint, p256dh, auth
     FROM push_subscriptions
     WHERE user_id = $1 AND dead_at IS NULL`,
    [userId],
  );
  const payload = JSON.stringify({
    title: notification.title.slice(0, 100),
    body: notification.body.slice(0, 300),
  });
  const totals: PushResult = {
    attempted: result.rows.length,
    delivered: 0,
    failed: 0,
    removed: 0,
  };

  await Promise.all(
    result.rows.map(async (row) => {
      try {
        await sendNotification(
          {
            endpoint: row.endpoint,
            keys: { p256dh: row.p256dh, auth: row.auth },
          },
          payload,
          { TTL: 60 },
        );
        totals.delivered += 1;
      } catch (error) {
        const statusCode = getStatusCode(error);
        if (statusCode === 404 || statusCode === 410) {
          await query(
            `UPDATE push_subscriptions
             SET dead_at = now()
             WHERE id = $1 AND dead_at IS NULL`,
            [row.id],
          );
          totals.removed += 1;
        } else {
          totals.failed += 1;
          console.error("Test push delivery failed.", {
            statusCode: statusCode ?? "unknown",
          });
        }
      }
    }),
  );

  return totals;
};
