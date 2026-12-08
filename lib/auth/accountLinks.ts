import type { Session, UserRole } from "@/types/auth";

/**
 * Who may enter each part of the app. Every account holds exactly one of these groups, and each
 * route group's layout admits only its own (see ProtectedRoute) - a marketer who opens a buyer
 * page is sent back to the marketer dashboard, never shown the buyer one.
 */
export const STAFF_ROLES: readonly UserRole[] = [
  "super_admin",
  "auction_manager",
  "marketing",
  "legal",
  "finance",
  "gemologist",
  "executive",
  "senior_admin",
  "director",
  "marketing_director",
  "c_level",
  "escrow",
  "ledger",
];
export const BUYER_ROLES: readonly UserRole[] = ["buyer"];
export const SELLER_ROLES: readonly UserRole[] = ["seller"];
export const MARKETER_ROLES: readonly UserRole[] = ["agency_marketer"];
export const AGENCY_ADMIN_ROLES: readonly UserRole[] = ["agency_admin"];
export const INFLUENCER_ROLES: readonly UserRole[] = ["influencer"];

export function hasAnyRole(session: Session | null | undefined, roles: readonly UserRole[]): boolean {
  return !!session && session.roles.some((r) => roles.includes(r));
}

/** Only buyers bid in salerooms and buy lots; every other role views lots, never buys them. */
export function isBuyer(session: Session | null | undefined): boolean {
  return hasAnyRole(session, BUYER_ROLES);
}

export interface AccountLinks {
  /** The signed-in user's own profile page. */
  profile: string;
  /** Their home inside the app. */
  dashboard: string;
}

/**
 * Where a signed-in user's account lives, by role. Checked in the same order the login page uses
 * to redirect after sign-in, so the navbar and the post-login landing never disagree.
 */
export function accountLinksFor(session: Session): AccountLinks {
  if (hasAnyRole(session, AGENCY_ADMIN_ROLES)) return { profile: "/agency-admin/dashboard", dashboard: "/agency-admin/dashboard" };
  if (hasAnyRole(session, MARKETER_ROLES)) return { profile: "/marketer/profile", dashboard: "/marketer/listings" };
  if (hasAnyRole(session, INFLUENCER_ROLES)) return { profile: "/influencer/profile", dashboard: "/influencer/dashboard" };
  if (session.roles.includes("escrow")) return { profile: "/admin/profile", dashboard: "/escrow-account" };
  if (session.roles.includes("ledger")) return { profile: "/admin/profile", dashboard: "/ledger" };
  if (hasAnyRole(session, STAFF_ROLES)) return { profile: "/admin/profile", dashboard: "/dashboard" };
  if (hasAnyRole(session, SELLER_ROLES)) return { profile: "/seller/profile", dashboard: "/seller/dashboard" };
  return { profile: "/profile", dashboard: "/home" };
}

/** "Aiko T." from "Aiko Tanaka" - short enough for the navbar. */
export function shortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Account";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

/** "AT" from "Aiko Tanaka". */
export function initialsOf(fullName: string): string {
  return (
    fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
