// The parameters an influencer's link arrives with (who referred the visitor, their promo code, and
// the UTM tags). They are carried along when a visitor is sent to sign in or register and on to the
// page they were going to, so the campaign stays visible in every URL of the journey.

const TRACKING_KEYS = ["ref", "promo", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

/** Just the tracking parameters of `search` (a query string, with or without "?"). */
export function trackingParams(search: string | URLSearchParams | null | undefined): URLSearchParams {
  const from = search instanceof URLSearchParams ? search : new URLSearchParams(search ?? "");
  const out = new URLSearchParams();
  for (const key of TRACKING_KEYS) {
    const value = from.get(key);
    if (value) out.set(key, value);
  }
  return out;
}

/** `href` with the tracking parameters of `search` added (existing ones in `href` are kept). */
export function withTracking(href: string, search: string | URLSearchParams | null | undefined): string {
  const tracking = trackingParams(search);
  if ([...tracking.keys()].length === 0) return href;
  const [path, query = ""] = href.split("?", 2);
  const params = new URLSearchParams(query);
  for (const [key, value] of tracking) if (!params.has(key)) params.set(key, value);
  return `${path}?${params.toString()}`;
}

/** Where a buyer goes after signing in (or registering) when they were sent from `redirect`. */
export function buyerDestination(redirect: string | null): string {
  if (redirect?.startsWith("/browse-properties/")) {
    return `/properties/${redirect.slice("/browse-properties/".length)}?buy=true`;
  }
  // Only paths on this site (not "//other.site").
  return redirect?.startsWith("/") && !redirect.startsWith("//") ? redirect : "/home";
}

/** The sign-in (or sign-up) page, remembering where to go next and the link's tracking. */
export function authHref(page: "/login" | "/signup", redirect: string | null, search: string | URLSearchParams | null): string {
  const href = redirect?.startsWith("/") && !redirect.startsWith("//") ? `${page}?redirect=${encodeURIComponent(redirect)}` : page;
  return withTracking(href, search);
}
