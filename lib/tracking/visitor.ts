// Website visitor tracking, browser side. VisitorTracker (components/tracking) reports page views and
// active time per page; pages report searches with trackSearch(). Events are batched and sent to
// POST /api/v1/track (server/services/visitors.ts), which the agency admin reads as website leads.
// Tracking must never get in the visitor's way: every failure here is swallowed.

const VISITOR_KEY = "pvx_vid";
const CONTEXT_SENT_KEY = "pvx_ctx";
const ENDPOINT = "/api/v1/track";
const FLUSH_MS = 5_000;
const DWELL_MS = 15_000;
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// Staff portals are not part of the visitor's journey.
const EXCLUDED_PREFIXES = [
  "/admin",
  "/agency-admin",
  "/marketer",
  "/influencer",
  "/seller/",
  "/dashboard",
  "/crm",
  "/reports",
  "/approvals",
  "/auctions",
  "/listings",
  "/campaigns",
  "/tasks",
  "/api",
];

type TrackEvent = {
  id: string;
  kind: "page_view" | "search" | "dwell" | "identify" | "chat" | "chat_reply";
  path?: string | null;
  property_id?: string | null;
  auction_id?: string | null;
  category_id?: string | null;
  category_slug?: string | null;
  search?: string | null;
  reply?: string | null;
  seconds?: number | null;
};

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

let accessToken: string | null = null;
let publicIp: string | null = null;
let publicIpRequested = false;
const PUBLIC_IP_KEY = "pvx_ip";

/**
 * This device's public IP (ipify: free, no key), looked up once per tab. The server only uses it
 * when the address it sees itself is a local / private one (development, or a proxy hiding the
 * visitor), so on the live site a visitor cannot make up their IP.
 */
function requestPublicIp(): void {
  if (publicIpRequested || typeof window === "undefined") return;
  publicIpRequested = true;
  try {
    publicIp = sessionStorage.getItem(PUBLIC_IP_KEY);
    if (publicIp) return;
  } catch {
    // No sessionStorage: look it up for this page.
  }
  void fetch("https://api.ipify.org?format=json", { signal: AbortSignal.timeout(5_000) })
    .then((res) => (res.ok ? (res.json() as Promise<{ ip?: string }>) : null))
    .then((data) => {
      if (!data?.ip) return;
      publicIp = data.ip;
      try {
        sessionStorage.setItem(PUBLIC_IP_KEY, data.ip);
      } catch {
        // Not remembered: looked up again on the next page load.
      }
    })
    .catch(() => undefined);
}
let queue: TrackEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let memoryVisitorId: string | null = null;

// The page view being timed: its event id, the active seconds banked so far, and when the current
// visible stretch began (null while the tab is hidden).
let current: { id: string; banked: number; since: number | null; reported: number } | null = null;

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** This browser's visitor id (made on first use). */
export function visitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id || !UUID_RE.test(id)) {
      id = newId();
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    memoryVisitorId ??= newId();
    return memoryVisitorId;
  }
}

/** Where this browser came from, sent with the first batch of each tab. */
function firstContext() {
  try {
    if (sessionStorage.getItem(CONTEXT_SENT_KEY)) return null;
    sessionStorage.setItem(CONTEXT_SENT_KEY, "1");
  } catch {
    // No sessionStorage: send it every time, the server only uses it once.
  }
  const params = new URLSearchParams(window.location.search);
  return {
    referrer: document.referrer || null,
    landing_path: window.location.pathname,
    utm_source: params.get("utm_source"),
    utm_medium: params.get("utm_medium"),
    utm_campaign: params.get("utm_campaign"),
    ref: params.get("ref"),
  };
}

export function isTrackedPath(pathname: string): boolean {
  return !EXCLUDED_PREFIXES.some((p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p));
}

export function setTrackingToken(token: string | null): void {
  const signedIn = !accessToken && !!token;
  accessToken = token;
  // A session just appeared (sign-in, Google, 2FA, or a restored session): link this browser to the
  // account now rather than on the next page view.
  if (signedIn && typeof window !== "undefined" && isTrackedPath(window.location.pathname)) {
    enqueue({ id: newId(), kind: "identify" });
    flush();
  }
}

export function trackingToken(): string | null {
  return accessToken;
}

function enqueue(event: TrackEvent): void {
  requestPublicIp();
  queue.push(event);
  if (queue.length >= 20) {
    flush();
    return;
  }
  flushTimer ??= setTimeout(flush, FLUSH_MS);
}

/** Send what is queued. keepalive lets it finish while the page is closing. */
export function flush(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!queue.length || typeof window === "undefined") return;
  const events = queue.slice(0, 50);
  queue = queue.slice(50);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  try {
    void fetch(ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({ visitor_id: visitorId(), context: firstContext(), client_ip: publicIp, events }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Ignored: tracking is best effort.
  }
  if (queue.length) flushTimer = setTimeout(flush, FLUSH_MS);
}

function activeSeconds(): number {
  if (!current) return 0;
  const running = current.since !== null ? (Date.now() - current.since) / 1000 : 0;
  return Math.round(current.banked + running);
}

/** Report the current page's time if it grew since the last report. */
function reportDwell(): void {
  if (!current) return;
  const seconds = activeSeconds();
  if (seconds <= current.reported) return;
  current.reported = seconds;
  enqueue({ id: current.id, kind: "dwell", seconds });
}

/** Called on every route change. Ends timing of the previous page and starts the new one. */
export function trackPageView(pathname: string, search: string): void {
  reportDwell();
  current = null;
  if (!isTrackedPath(pathname)) {
    flush();
    return;
  }

  const id = newId();
  const params = new URLSearchParams(search);
  const uuid = pathname.match(UUID_RE)?.[0] ?? null;
  const isAuction = /auction/i.test(pathname);
  const collection = pathname.match(/^\/collections\/([a-z0-9-]+)/i)?.[1] ?? null;
  const category = params.get("category");

  enqueue({
    id,
    kind: "page_view",
    path: (pathname + (search ? `?${search}` : "")).slice(0, 500),
    property_id: uuid && !isAuction ? uuid : null,
    auction_id: uuid && isAuction ? uuid : null,
    category_id: category && UUID_RE.test(category) ? category : null,
    category_slug: collection,
  });
  current = {
    id,
    banked: 0,
    since: document.visibilityState === "visible" ? Date.now() : null,
    reported: 0,
  };
}

/** A search the visitor ran (typed text and/or a category filter). */
export function trackSearch(term: string, categoryId?: string | null): void {
  const text = term.trim().slice(0, 200);
  if (!text && !categoryId) return;
  if (typeof window === "undefined" || !isTrackedPath(window.location.pathname)) return;
  enqueue({
    id: newId(),
    kind: "search",
    path: window.location.pathname,
    search: text || null,
    category_id: categoryId && UUID_RE.test(categoryId) ? categoryId : null,
  });
}

/**
 * A question asked in Provenix AI (the chat bubble), on any page: the agency admin and the super
 * admin read the conversation on the visitor's page. Sent straight away, the chat may be the last
 * thing they do. Returns the event's id, for trackChatReply.
 */
export function trackChat(question: string): string | null {
  const text = question.trim().replace(/\s+/g, " ");
  if (!text || typeof window === "undefined") return null;
  const id = newId();
  enqueue({ id, kind: "chat", path: window.location.pathname.slice(0, 500), search: clip(text, 1000) });
  flush();
  return id;
}

/** Provenix AI's answer to the question trackChat recorded as `chatId`. */
export function trackChatReply(chatId: string | null, reply: string): void {
  const text = reply.trim();
  if (!chatId || !text || typeof window === "undefined") return;
  enqueue({ id: chatId, kind: "chat_reply", reply: clip(text, 4000) });
  flush();
}

/** Pause timing while the tab is hidden and send everything, since the page may never come back. */
export function onVisibilityChange(): void {
  if (!current) return;
  if (document.visibilityState === "hidden") {
    if (current.since !== null) {
      current.banked += (Date.now() - current.since) / 1000;
      current.since = null;
    }
    reportDwell();
    flush();
  } else if (current.since === null) {
    current.since = Date.now();
  }
}

/** Periodic time report, so a crashed or killed tab still leaves most of its time recorded. */
export function startDwellTicker(): () => void {
  const timer = setInterval(() => {
    if (document.visibilityState === "visible") reportDwell();
  }, DWELL_MS);
  return () => clearInterval(timer);
}

/** A location the visitor agreed to share (LocationPrompt), with the place it resolves to. */
export function sendLocation(location: {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  city: string | null;
  region: string | null;
  country: string | null;
  country_code: string | null;
}): void {
  // Page views first, so the visitor row exists when the location arrives.
  flush();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  setTimeout(() => {
    try {
      void fetch("/api/v1/track/location", {
        method: "POST",
        headers,
        body: JSON.stringify({ visitor_id: visitorId(), ...location }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Ignored: tracking is best effort.
    }
  }, 1_000);
}
