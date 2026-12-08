// The portfolio has no backend: this answers the home page's /api/v1/* requests in the browser
// from the sample data in data/*.json, so the page's own code runs unchanged.
//
// Auction times in the data are from the moment it was captured; they are moved forward by the
// time since then, so live lots stay live and the countdowns keep running.

import auctionsData from "@/data/auctions.json";
import categories from "@/data/categories.json";
import currencies from "@/data/currencies.json";
import meta from "@/data/meta.json";
import properties from "@/data/properties.json";
import translations from "@/data/translations.json";

type Row = Record<string, unknown>;

const shiftMs = Date.now() - Date.parse(meta.captured_at);
const shift = (iso: unknown) => (typeof iso === "string" ? new Date(Date.parse(iso) + shiftMs).toISOString() : iso);

const auctions: Row[] = (auctionsData as Row[]).map((a) => ({
  ...a,
  starts_at: shift(a.starts_at),
  ends_at: shift(a.ends_at),
}));

/** A live auction whose shifted end has passed (the page was left open) shows as ended. */
function withStatus(a: Row): Row {
  const now = Date.now();
  const ends = Date.parse(String(a.ends_at));
  const starts = Date.parse(String(a.starts_at));
  const status = now >= ends ? "ended" : now >= starts ? "live" : "upcoming";
  return { ...a, status };
}

// The login and sign-up forms work as on the real site, and answer this when sent.
const DEMO_ONLY = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/login/google",
  "/api/v1/auth/register",
  "/api/v1/auth/register/google",
  "/api/v1/auth/forgot-password",
]);
const DEMO_MESSAGE = "This is a portfolio demo: signing in and creating accounts are turned off.";

function json(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function page(items: Row[], params: URLSearchParams): Response {
  const size = Math.max(1, Number(params.get("size") ?? 20));
  const number = Math.max(1, Number(params.get("page") ?? 1));
  return json({ items: items.slice((number - 1) * size, number * size), total: items.length, page: number, size });
}

function notFound(): Response {
  return json({ error: { code: "not_found", message: "Not available in the portfolio demo." } }, 404);
}

function translate(body: unknown): Record<string, string> {
  const { lang, texts } = (body ?? {}) as { lang?: string; texts?: string[] };
  const table = (translations as Record<string, Record<string, string>>)[lang ?? ""] ?? {};
  const out: Record<string, string> = {};
  for (const text of texts ?? []) if (table[text]) out[text] = table[text];
  return out;
}

function handle(method: string, url: URL, requestBody: unknown): Response | null {
  const p = url.pathname.replace(/\/$/, "");
  const q = url.searchParams;

  if (method === "GET") {
    if (p === "/api/v1/categories/public") return json(categories);
    if (p === "/api/v1/public/currencies") return json(currencies);
    if (p === "/api/v1/properties/public") {
      const search = q.get("search")?.toLowerCase();
      const category = q.get("category_id");
      const items = (properties as Row[]).filter(
        (r) =>
          (!category || r.category_id === category) &&
          (!search || String(r.title).toLowerCase().includes(search)),
      );
      return page(items, q);
    }
    const lot = p.match(/^\/api\/v1\/properties\/public\/([^/]+)$/);
    if (lot) {
      const found = (properties as Row[]).find((r) => r.id === lot[1]);
      return found ? json(found) : notFound();
    }
    if (p === "/api/v1/auctions/public") {
      const status = q.get("status");
      const items = auctions
        .map(withStatus)
        .filter((a) => (status ? a.status === status : a.status !== "ended"));
      return page(items, q);
    }
    // No browsing history in a demo: everyone sees the page in its usual order.
    if (p === "/api/v1/track/profile") return json({ has_signal: false });
    // Sign-up's "auction house" choice.
    if (p === "/api/v1/auth/auction-houses") return json([{ id: "00000000-0000-4000-8000-0000000000aa", name: "Provenix" }]);
  }

  if (method === "POST" && DEMO_ONLY.has(p)) {
    return json({ error: { code: "demo_only", message: DEMO_MESSAGE } }, 403);
  }

  if (method === "POST") {
    // Signed out, always: there are no accounts in the portfolio.
    if (p === "/api/v1/auth/refresh") {
      return json({ error: { code: "unauthorized", message: "Not signed in." } }, 401);
    }
    // 繁 / 简: the real site's saved Google translations (data/translations.json). A text that isn't
    // there stays English.
    if (p === "/api/v1/i18n/translate") return json({ translations: translate(requestBody), enabled: true });
    // The private admission and contact forms: accepted, sent nowhere.
    if (p === "/api/v1/public/website-leads") return json({ id: "demo", status: "new" }, 201);
    if (p === "/api/v1/public/contact") return json({ ok: true });
    if (p.startsWith("/api/v1/track")) return json(null, 204);
  }

  return p.startsWith("/api/") ? notFound() : null;
}

let installed = false;

/** Route the page's API requests to the sample data. Call once, in the browser, before it loads. */
export function installMockApi(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const request = input instanceof Request ? input : null;
    const url = new URL(request ? request.url : String(input), window.location.origin);
    const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
    // The visitor's public IP lookup (real site's visitor tracking): not needed here.
    if (url.hostname === "api.ipify.org") return json({});
    if (url.origin === window.location.origin) {
      let requestBody: unknown = null;
      try {
        const text = typeof init?.body === "string" ? init.body : request ? await request.clone().text() : "";
        requestBody = text ? JSON.parse(text) : null;
      } catch {
        // Not JSON (a file upload): not needed by any answer here.
      }
      const response = handle(method, url, requestBody);
      if (response) return response;
    }
    return realFetch(input, init);
  };
}
