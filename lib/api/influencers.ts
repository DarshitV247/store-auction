import { apiClient } from "@/lib/api/client";
import type { UserStatus } from "@/types/auth";

// Influencers: created by a super admin, they bring buyers through a referral link and earn the
// commission the super admin sets on those buyers' purchases from that auction house.

export interface InfluencerSummary {
  buyers: number;
  sellers: number;
  sales: number;
  sales_total: string;
  commission_paid: string;
  commission_pending: string;
}

export type VerificationStatus = "draft" | "pending" | "verified" | "rejected";

export const PLATFORMS = [
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
  { value: "facebook", label: "Facebook" },
  { value: "x", label: "X (Twitter)" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "pinterest", label: "Pinterest" },
  { value: "snapchat", label: "Snapchat" },
  { value: "twitch", label: "Twitch" },
  { value: "blog", label: "Blog / website" },
  { value: "other", label: "Other" },
] as const;
export type PlatformName = (typeof PLATFORMS)[number]["value"];

export interface SocialPlatform {
  platform: PlatformName;
  handle: string;
  url: string;
  followers: number;
}

/** The influencer's profile, verified by a super admin or marketer before their link is issued. */
export interface InfluencerProfile {
  /** "hired": created by a super admin or a seller; "independent": signed up themselves. */
  engagement: "hired" | "independent";
  verification_status: VerificationStatus;
  verified: boolean;
  /** Why it was rejected (or a note left when verifying). */
  verification_note: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  platforms: SocialPlatform[];
  total_followers: number;
  home_area: string | null;
  service_areas: string[];
  audience_types: string[];
  bio: string | null;
  seller_id: string | null;
  seller: string | null;
}

export interface InfluencerProfileUpdate {
  platforms: SocialPlatform[];
  home_area: string | null;
  service_areas: string[];
  audience_types: string[];
  bio: string | null;
  submit: boolean;
}

export interface Influencer {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  status: UserStatus;
  country: string | null;
  last_login_at: string | null;
  created_at: string;
  roles: string[];
  referral_code: string | null;
  summary: InfluencerSummary | null;
  /** The auction house they work for; null: the platform-wide pool. */
  house?: string | null;
  profile: InfluencerProfile;
}

export interface InfluencerAccount extends Influencer {
  auction_house: string | null;
}

export interface ReferredBuyer {
  id: string;
  full_name: string;
  /** Only the super admin sees contact details. */
  email: string | null;
  country: string | null;
  status: UserStatus;
  joined_at: string;
  purchases: number;
  spent: string;
  kyc_status: "pending" | "approved" | "rejected" | null;
}

export interface AttributedSale {
  escrow_id: string;
  property_id: string;
  property_title: string | null;
  property_image_url: string | null;
  buyer_id: string | null;
  buyer_name: string | null;
  amount: string;
  state: "funds_locked" | "asset_held" | "authenticated" | "released";
  commission_amount: string | null;
  commission_paid_at: string | null;
  created_at: string;
  /** How the sale was credited to the influencer. */
  attribution: { source: "promo_code" | "referral_code" | "referred_buyer"; code?: string } | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface ReferralInfo {
  referral_code: string;
  influencer_name: string;
  auction_house: string | null;
}

function qs(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const s = query.toString();
  return s ? `?${s}` : "";
}

/**
 * The link an influencer shares: the landing page, with their code and UTM tags (so the visit shows
 * as theirs in Website Visitors and in any analytics). The browser remembers the code, so buyers and
 * sellers are credited to the influencer whenever they sign up (lib/tracking/referral.ts).
 */
export function referralLink(code: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const params = new URLSearchParams({
    ref: code,
    utm_source: "influencer",
    utm_medium: "referral",
    utm_campaign: code.toLowerCase(),
  });
  return `${origin}/?${params.toString()}`;
}

// --- Super admin ----------------------------------------------------------------------------

const BASE = "/api/v1/admin/influencers";

export function listInfluencers(
  accessToken: string,
  params: {
    page?: number;
    size?: number;
    search?: string;
    status?: UserStatus;
    verification?: VerificationStatus;
  } = {},
): Promise<Page<Influencer>> {
  return apiClient.get<Page<Influencer>>(`${BASE}${qs(params)}`, { accessToken });
}

/** Verify or reject a submitted profile (super admin or marketer). */
export function reviewInfluencer(
  accessToken: string,
  userId: string,
  payload: { decision: "verify" | "reject"; note?: string | null },
): Promise<Influencer> {
  return apiClient.post<Influencer>(`${BASE}/${userId}/verification`, payload, { accessToken });
}

export function getInfluencer(accessToken: string, userId: string): Promise<Influencer> {
  return apiClient.get<Influencer>(`${BASE}/${userId}`, { accessToken });
}

export function updateInfluencer(
  accessToken: string,
  userId: string,
  payload: { full_name?: string; status?: "active" | "suspended" },
): Promise<Influencer> {
  return apiClient.patch<Influencer>(`${BASE}/${userId}`, payload, { accessToken });
}

export function deleteInfluencer(accessToken: string, userId: string): Promise<void> {
  return apiClient.delete<void>(`${BASE}/${userId}`, { accessToken });
}

export function listInfluencerBuyers(
  accessToken: string,
  userId: string,
  params: { page?: number; size?: number } = {},
): Promise<Page<ReferredBuyer>> {
  return apiClient.get<Page<ReferredBuyer>>(`${BASE}/${userId}/buyers${qs(params)}`, { accessToken });
}

export function listInfluencerSales(
  accessToken: string,
  userId: string,
  params: { page?: number; size?: number } = {},
): Promise<Page<AttributedSale>> {
  return apiClient.get<Page<AttributedSale>>(`${BASE}/${userId}/sales${qs(params)}`, { accessToken });
}

// --- The influencer themselves ----------------------------------------------------------------

export function getMyInfluencerAccount(accessToken: string): Promise<InfluencerAccount> {
  return apiClient.get<InfluencerAccount>("/api/v1/influencer/me", { accessToken });
}

export function getMyInfluencerProfile(accessToken: string): Promise<InfluencerProfile> {
  return apiClient.get<InfluencerProfile>("/api/v1/influencer/me/profile", { accessToken });
}

export function saveMyInfluencerProfile(
  accessToken: string,
  payload: InfluencerProfileUpdate,
): Promise<InfluencerProfile> {
  return apiClient.put<InfluencerProfile>("/api/v1/influencer/me/profile", payload, { accessToken });
}

export function listMyBuyers(
  accessToken: string,
  params: { page?: number; size?: number } = {},
): Promise<Page<ReferredBuyer>> {
  return apiClient.get<Page<ReferredBuyer>>(`/api/v1/influencer/me/buyers${qs(params)}`, {
    accessToken,
  });
}

export function listMySales(
  accessToken: string,
  params: { page?: number; size?: number } = {},
): Promise<Page<AttributedSale>> {
  return apiClient.get<Page<AttributedSale>>(`/api/v1/influencer/me/sales${qs(params)}`, {
    accessToken,
  });
}

// --- Public ---------------------------------------------------------------------------------

export function lookupReferral(code: string): Promise<ReferralInfo> {
  return apiClient.get<ReferralInfo>(`/api/v1/auth/referral/${encodeURIComponent(code)}`);
}

export interface SellerCodeInfo {
  seller_code: string;
  seller_name: string;
  auction_house: string | null;
}

/** Who a seller code belongs to, for the influencer sign-up. */
export function lookupSellerCode(code: string): Promise<SellerCodeInfo> {
  return apiClient.get<SellerCodeInfo>(`/api/v1/auth/seller-code/${encodeURIComponent(code)}`);
}

/** The signed-in seller's code for influencers. */
export function getMySellerCode(accessToken: string): Promise<{ seller_code: string }> {
  return apiClient.get<{ seller_code: string }>("/api/v1/seller/influencer-code", { accessToken });
}

/** A buyer or seller an influencer brought in, and what they bought or sold since. */
export interface ReferredUser {
  id: string;
  full_name: string;
  email: string;
  country: string | null;
  status: string;
  role: "buyer" | "seller";
  /** "signup": signed up through the link; "login": an existing account that signed in after it. */
  referral_method: "signup" | "login" | null;
  referred_at: string;
  joined_at: string;
  kyc_status: string | null;
  purchases: number;
  spent: string;
  listings: number;
  sold: number;
  sales_total: string;
}

export function listInfluencerReferrals(
  accessToken: string,
  influencerId: string,
  params: { page?: number; size?: number; role?: "buyer" | "seller" } = {},
): Promise<Page<ReferredUser>> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.size) query.set("size", String(params.size));
  if (params.role) query.set("role", params.role);
  const qs = query.toString();
  return apiClient.get<Page<ReferredUser>>(
    `/api/v1/admin/influencers/${influencerId}/referrals${qs ? `?${qs}` : ""}`,
    { accessToken },
  );
}

/** Everything the seller entered about a listing, as an influencer sees it ("View more"). */
export interface InfluencerListing {
  id: string;
  title: string;
  status: string;
  sale_mode: "buy_now" | "auction";
  reserve_price: string;
  description: string | null;
  address: string;
  category_name: string;
  image_url: string | null;
  images: { id: string; image_url: string }[];
  model_url: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area_sqft: number | null;
  custom_fields: Record<string, string> | null;
  created_at: string;
  seller_name: string | null;
  house_name: string | null;
  auction: { id: string; starts_at: string; ends_at: string } | null;
  /** The commission (percent of the sale) the influencer earns on it. */
  commission_percent: string | null;
  /** Their promo code for it, when it's assigned to them. */
  promo: { code: string; discount_type: "percent" | "fixed"; discount_value: string } | null;
}

export function getInfluencerListing(accessToken: string, propertyId: string): Promise<InfluencerListing> {
  return apiClient.get<InfluencerListing>(`/api/v1/influencer/me/listings/${propertyId}`, { accessToken });
}
