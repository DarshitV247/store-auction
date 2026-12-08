// Influencer referrals, browser side. An influencer's link opens the landing page with ?ref=CODE
// (plus UTM tags, lib/api/influencers.ts referralLink). The code is kept on this browser so the
// visitor is credited to the influencer whenever they sign up - as a buyer or a seller - or, for an
// existing buyer / seller with no influencer yet, when they next sign in (POST /auth/referral/claim).

const KEY = "pvx_ref";
/** How long a followed link keeps crediting its influencer. */
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const CODE = /^[A-Za-z0-9]{4,40}$/;

/** Remember ?ref=CODE from the current URL (the latest link followed wins). */
export function captureReferral(search: string): void {
  const code = new URLSearchParams(search).get("ref")?.trim();
  if (!code || !CODE.test(code)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: code.toUpperCase(), at: Date.now() }));
  } catch {
    // Storage blocked: the code still works on the page it was opened on.
  }
}

/** The referral code this browser followed in the last 30 days, or null. */
export function storedReferral(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { code?: string; at?: number } | null;
    if (!saved?.code || !CODE.test(saved.code) || !saved.at || Date.now() - saved.at > KEEP_MS) return null;
    return saved.code;
  } catch {
    return null;
  }
}

const PROMO_KEY = "pvx_promo";

/**
 * Remember ?promo=CODE from an influencer's promo link, so it is filled in at checkout. Kept as
 * long as a referral code.
 */
export function capturePromo(search: string): void {
  const code = new URLSearchParams(search).get("promo")?.trim();
  if (!code || !CODE.test(code)) return;
  try {
    localStorage.setItem(PROMO_KEY, JSON.stringify({ code: code.toUpperCase(), at: Date.now() }));
  } catch {
    // Storage blocked.
  }
}

/** The promo code from an influencer link followed in the last 30 days, or null. */
export function storedPromo(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(PROMO_KEY) ?? "null") as { code?: string; at?: number } | null;
    if (!saved?.code || !CODE.test(saved.code) || !saved.at || Date.now() - saved.at > KEEP_MS) return null;
    return saved.code;
  } catch {
    return null;
  }
}

/** The code to suggest at checkout: a promo code from a link, else the influencer's referral code. */
export function suggestedCode(): string | null {
  return storedPromo() ?? storedReferral();
}

export function clearReferral(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
}

let claiming = false;

/**
 * Signed in with a remembered code: credit this account to the influencer if it has none yet. The
 * server decides (buyers and sellers only, never over an existing influencer); the code is then
 * forgotten either way.
 */
export function claimReferral(accessToken: string): void {
  const code = storedReferral();
  if (!code || claiming) return;
  claiming = true;
  fetch("/api/v1/auth/referral/claim", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ code }),
  })
    .then((res) => {
      if (res.ok) clearReferral();
    })
    .catch(() => undefined)
    .finally(() => {
      claiming = false;
    });
}
