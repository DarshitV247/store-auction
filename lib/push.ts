// Web push client glue. Call enablePush(accessToken) from a UI toggle (e.g. after login or a
// "Turn on notifications" button) to register the device; disablePush to turn it off.
 
// Relative base — proxied to backend by Next.js rewrites, no CORS needed.
const API_BASE_URL = "";
 
async function api<T>(path: string, accessToken: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...init?.headers,
    },
  });
  if (!response.ok) throw new Error(`push request failed: ${response.status}`);
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}
 
function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const buffer = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) view[i] = raw.charCodeAt(i);
  return view;
}
 
// Set when the user turns notifications off on this device, cleared when they turn them back on.
// The browser permission stays "granted" after a disable, so this is what stops us re-subscribing
// on our own. Per device because push subscriptions are per device; the backend keeps no preference.
const DISABLED_KEY = "notifications-disabled";

export function isPushDisabledByUser(): boolean {
  try {
    return localStorage.getItem(DISABLED_KEY) === "1";
  } catch {
    return false;
  }
}

function setPushDisabledByUser(disabled: boolean) {
  try {
    if (disabled) localStorage.setItem(DISABLED_KEY, "1");
    else localStorage.removeItem(DISABLED_KEY);
  } catch {
    // storage unavailable (private mode) - the subscription itself still reflects the state
  }
}

export async function enablePush(accessToken: string): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  // Only prompt when the browser hasn't decided yet; never re-ask once granted or denied.
  if (Notification.permission === "denied") return false;
  if (Notification.permission === "default" && (await Notification.requestPermission()) !== "granted") return false;
 
  const registration = await navigator.serviceWorker.register("/sw.js");
  const { public_key } = await api<{ public_key: string }>("/push/vapid-key", accessToken);
  if (!public_key) return false;
 
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(public_key),
    }));
 
  // await api("/push/subscribe", accessToken, {
  //   method: "POST",
  //   body: JSON.stringify(subscription.toJSON()),
  // });
  await api("/push/subscribe", accessToken, {
  method: "POST",
  body: JSON.stringify({
    ...subscription.toJSON(),
    origin: window.location.origin,
  }),
});
  setPushDisabledByUser(false);
  return true;
}
 
/**
 * Stop this browser getting the signed-in user's notifications - on logout, or when their session
 * has ended. With a token the server forgets the device at once; without one the browser just drops
 * the subscription and the server removes it on its next send (the endpoint is gone). The user's
 * on/off choice is kept: signing in again turns notifications back on unless they turned them off.
 */
export async function forgetPushDevice(accessToken?: string | null): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  if (accessToken) {
    await api("/push/unsubscribe", accessToken, {
      method: "POST",
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => undefined);
  }
  await subscription.unsubscribe();
}

export async function disablePush(accessToken: string): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    await api("/push/unsubscribe", accessToken, {
      method: "POST",
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    await subscription.unsubscribe();
  }
  setPushDisabledByUser(true);
}
 
 