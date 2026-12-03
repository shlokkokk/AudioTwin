import * as webpush from "web-push";
import { dbQuery } from "@/lib/db/pool";

interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return false;

  const subject = process.env.VAPID_SUBJECT || "mailto:support@audiotwin.app";
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function sendPushToUser(targetUserId: string, payload: PushPayload): Promise<void> {
  if (!ensureVapidConfigured()) return;

  try {
    const subs = await dbQuery<{ endpoint: string; p256dh: string; auth: string }>(
      "select endpoint, p256dh, auth from public.push_subscriptions where user_id = $1",
      [targetUserId]
    );

    if (subs.length === 0) return;

    const message = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/connections",
    });

    const staleEndpoints: string[] = [];

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            message
          );
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    if (staleEndpoints.length > 0) {
      await dbQuery(
        "delete from public.push_subscriptions where endpoint = any($1::text[])",
        [staleEndpoints]
      );
    }
  } catch {
    // Push delivery failure must never break the primary request
  }
}
