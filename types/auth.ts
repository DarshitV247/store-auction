export type UserRole =
  | "super_admin"
  | "auction_manager"
  | "marketing"
  | "legal"
  | "finance"
  | "gemologist"
  | "buyer"
  | "seller"
  | "executive"
  | "senior_admin"
  | "director"
  | "marketing_director"
  | "c_level"
  | "escrow"
  | "ledger"
  | "agency_admin"
  | "agency_marketer"
  | "influencer";

export type UserStatus = "pending_verification" | "active" | "suspended" | "deleted";

export type PermissionLevel = "none" | "view" | "full";

export type PermissionModule =
  | "buyer_crm"
  | "seller_crm"
  | "lead_management"
  | "asset_management"
  | "auction_management"
  | "bid_management"
  | "marketing_campaigns"
  | "ai_configuration"
  | "payment_escrow"
  | "reports"
  | "system_settings"
  | "user_management"
  | "notifications";

export interface Session {
  /** The agency admin, or a marketer of the agency itself (not of an auction house). */
  agency_staff?: boolean;
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  status: UserStatus;
  country: string | null;
  business_type: string | null;
  email_verified_at: string | null;
  last_login_at: string | null;
  roles: UserRole[];
  permissions: Record<PermissionModule, PermissionLevel>;
  /** Google Authenticator two-factor login is switched on for this account. */
  mfa_enabled?: boolean;
  /** Mobile number (E.164) and when it was verified by SMS code (null: not yet). */
  phone?: string | null;
  phone_verified_at?: string | null;
}

export interface AccessToken {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
}

/** /auth/login: a session, or — when the user has 2FA on — a challenge for the authenticator code. */
export interface LoginResponse {
  access_token: string | null;
  token_type: "bearer";
  expires_in: number | null;
  mfa_required: boolean;
  mfa_token: string | null;
}

/** What useAuth().login resolves to: signed in, or waiting for the 6-digit code. */
export type LoginResult =
  | { status: "signed_in"; session: Session }
  | { status: "mfa_required"; mfaToken: string };

export interface MfaSetup {
  secret: string;
  otpauth_url: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  /** Phone only: the account type picked before the form; the server refuses a mismatch. */
  account_type?: "buyer" | "seller" | "influencer" | "staff";
}

// export interface RegisterPayload {
//   email: string;
//   password: string;
//   full_name: string;
//   role: "buyer" | "seller";
//   country?: string | null;
//   business_type?: string | null;
// }
export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  role: "buyer" | "seller" | "influencer";
  country?: string | null;
  business_type?: string | null;
  accepted_accuracy_agreement: boolean;
  /** Influencers only: a seller's code, to work with that seller (otherwise the platform pool). */
  seller_code?: string | null;
  /** Sellers only: their business or trading name (auction houses are chosen after sign-up). */
  business_name?: string | null;
  /** Buyers only: the influencer referral code from a ?ref= sign-up link. */
  referral_code?: string | null;
  /** Mobile number with country code (optional; verified by SMS code after sign-up). */
  phone?: string | null;
}

export interface AuctionHouse {
  id: string;
  name: string;
}

export interface ApiErrorField {
  field: string;
  reason: string;
}
