import { z } from "zod";
import { query } from "../../../src/db/pool";
import { getCurrentUser, requireApprovedUser } from "../../../src/lib/auth";
import { assertSameOrigin } from "../../../src/lib/security";
import { can } from "../../../src/lib/permissions";

const keySchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9_-]+$/);

const endpointSchema = z
  .string()
  .url()
  .max(2_048)
  .refine((endpoint) => {
    const url = new URL(endpoint);
    const hostname = url.hostname.toLowerCase();
    const isPushService =
      hostname === "fcm.googleapis.com" ||
      hostname === "web.push.apple.com" ||
      hostname === "updates.push.services.mozilla.com" ||
      hostname.endsWith(".push.services.mozilla.com") ||
      hostname.endsWith(".notify.windows.com");

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      isPushService
    );
  });

const subscriptionSchema = z
  .object({
    endpoint: endpointSchema,
    expirationTime: z.number().nullable().optional(),
    keys: z
      .object({
        p256dh: keySchema,
        auth: keySchema,
      })
      .strict(),
  })
  .strict();

const deleteSchema = z
  .object({
    endpoint: endpointSchema,
  })
  .strict();

const jsonResponse = (
  message: string,
  status: number,
): Response =>
  Response.json(
    { message },
    { status, headers: { "Cache-Control": "no-store" } },
  );

const authorizeRequest = async (
  request: Request,
): Promise<Response | { id: string }> => {
  try {
    assertSameOrigin(request.headers);
  } catch {
    return jsonResponse("Request could not be verified.", 403);
  }

  try {
    const user = await getCurrentUser();
    if (!can(user, "manage-own-push")) {
      return jsonResponse("An approved account is required.", 401);
    }

    return await requireApprovedUser();
  } catch {
    console.error("Push subscription authorization failed.");
    return jsonResponse("Subscription request could not be authorized.", 500);
  }
};

const readJson = async (request: Request): Promise<unknown | Response> => {
  try {
    return await request.json();
  } catch {
    return jsonResponse("Invalid request body.", 400);
  }
};

export const POST = async (request: Request): Promise<Response> => {
  const user = await authorizeRequest(request);
  if (user instanceof Response) {
    return user;
  }

  const input = await readJson(request);
  if (input instanceof Response) {
    return input;
  }

  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return jsonResponse("Invalid push subscription.", 400);
  }

  try {
    const result = await query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE
         SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, dead_at = NULL
         WHERE push_subscriptions.user_id = EXCLUDED.user_id
       RETURNING id`,
      [
        user.id,
        parsed.data.endpoint,
        parsed.data.keys.p256dh,
        parsed.data.keys.auth,
      ],
    );
    if (result.rowCount === 1) {
      return jsonResponse("Push subscription saved.", 200);
    }
  } catch {
    console.error("Could not save a push subscription.");
    return jsonResponse("Push subscription could not be saved.", 500);
  }

  return jsonResponse(
    "This browser subscription cannot be associated with this account.",
    409,
  );
};

export const DELETE = async (request: Request): Promise<Response> => {
  const user = await authorizeRequest(request);
  if (user instanceof Response) {
    return user;
  }

  const input = await readJson(request);
  if (input instanceof Response) {
    return input;
  }

  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) {
    return jsonResponse("Invalid push subscription.", 400);
  }

  try {
    await query(
      "DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2",
      [user.id, parsed.data.endpoint],
    );
  } catch {
    console.error("Could not remove a push subscription.");
    return jsonResponse("Push subscription could not be removed.", 500);
  }

  return jsonResponse("Push subscription removed.", 200);
};
