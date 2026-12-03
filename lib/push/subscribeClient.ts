function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

/**
 * Registers `/sw.js`, ensures a browser PushSubscription exists, and syncs it to `/api/push/subscribe`.
 * Safe to call silently when `Notification.permission === "granted"`, or after explicit user opt-in.
 */
export async function syncPushSubscription(): Promise<boolean> {
  if (!isPushSupported()) return false;
  if (Notification.permission !== "granted") return false;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (!publicKey) {
    console.warn("[push] Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY");
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const appServerKey = urlBase64ToUint8Array(publicKey) as unknown as BufferSource;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    } else {
      // If VAPID key rotated, re-subscribe cleanly
      try {
        const existingKey = subscription.options?.applicationServerKey;
        if (existingKey && existingKey.byteLength > 0) {
          const existingBytes = new Uint8Array(existingKey);
          const expectedBytes = urlBase64ToUint8Array(publicKey);
          const mismatch =
            existingBytes.length !== expectedBytes.length ||
            existingBytes.some((b, i) => b !== expectedBytes[i]);
          if (mismatch) {
            await subscription.unsubscribe();
            subscription = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: appServerKey,
            });
          }
        }
      } catch {
        // Keep existing subscription if browser doesn't expose options
      }
    }

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      console.warn("[push] Incomplete subscription keys");
      return false;
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      }),
    });

    if (!res.ok) {
      console.warn("[push] /api/push/subscribe failed:", res.status, await res.text().catch(() => ""));
    }
    return res.ok;
  } catch (err) {
    console.warn("[push] Subscription error:", err);
    return false;
  }
}

export async function requestAndSubscribePush(): Promise<NotificationPermission | "unsupported"> {
  if (!isPushSupported()) return "unsupported";
  const perm = await Notification.requestPermission();
  if (perm === "granted") {
    await syncPushSubscription();
  }
  return perm;
}
