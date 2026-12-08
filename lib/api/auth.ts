import { apiClient } from "@/lib/api/client";
import { visitorId } from "@/lib/tracking/visitor";
import type { AccessToken, LoginPayload, LoginResponse, MfaSetup, RegisterPayload, Session, AuctionHouse } from "@/types/auth";

const BASE = "/api/v1/auth";

export function register(payload: RegisterPayload): Promise<Session> {
  // Links this browser's visits to the new account (agency Website Visitors).
  return apiClient.post<Session>(`${BASE}/register`, payload, { headers: { "X-Visitor-Id": visitorId() } });
}

/** Auction houses a seller can sign up under (public). */
export function listAuctionHouses(): Promise<AuctionHouse[]> {
  return apiClient.get<AuctionHouse[]>(`${BASE}/auction-houses`);
}

export function login(payload: LoginPayload): Promise<LoginResponse> {
  return apiClient.post<LoginResponse>(`${BASE}/login`, payload);
}

/** Sign in with Google: exchange the Google ID token ("credential") for a session (existing accounts only). */
export function loginWithGoogle(credential: string, accountType?: LoginPayload["account_type"]): Promise<LoginResponse> {
  return apiClient.post<LoginResponse>(`${BASE}/login/google`, { credential, account_type: accountType });
}

/**
 * Sign up with Google: the role and its details from the sign-up form, plus Google's ID token. The
 * account is active at once (Google verified the email) and comes back signed in.
 */
export function registerWithGoogle(
  payload: Omit<RegisterPayload, "email" | "password" | "full_name"> & { credential: string },
): Promise<LoginResponse> {
  return apiClient.post<LoginResponse>(`${BASE}/register/google`, payload, { headers: { "X-Visitor-Id": visitorId() } });
}

/** Second login step for Google Authenticator accounts. */
export function loginWithMfaCode(mfaToken: string, code: string): Promise<AccessToken> {
  return apiClient.post<AccessToken>(`${BASE}/login/mfa`, { mfa_token: mfaToken, code });
}

export function startMfaSetup(accessToken: string): Promise<MfaSetup> {
  return apiClient.post<MfaSetup>(`${BASE}/mfa/setup`, undefined, { accessToken });
}

export function enableMfa(accessToken: string, code: string): Promise<{ enabled: boolean }> {
  return apiClient.post<{ enabled: boolean }>(`${BASE}/mfa/enable`, { code }, { accessToken });
}

/** Turn 2FA off — afterwards the password alone signs this user in. Needs a current code. */
export function disableMfa(accessToken: string, code: string): Promise<{ enabled: boolean }> {
  return apiClient.post<{ enabled: boolean }>(`${BASE}/mfa/disable`, { code }, { accessToken });
}
export function refresh(): Promise<AccessToken> {
  return apiClient.post<AccessToken>(`${BASE}/refresh`);
}

export function logout(accessToken: string): Promise<void> {
  return apiClient.post<void>(`${BASE}/logout`, undefined, { accessToken });
}

export function getMe(accessToken: string): Promise<Session> {
  return apiClient.get<Session>(`${BASE}/me`, { accessToken });
}

export function updateMyProfile(
  accessToken: string,
  payload: { full_name: string; avatar_url: string | null },
): Promise<Session> {
  return apiClient.patch<Session>(`${BASE}/me`, payload, { accessToken });
}

export function forgotPassword(email: string): Promise<void> {
  return apiClient.post<void>(`${BASE}/forgot-password`, { email });
}

export function resetPassword(token: string, password: string): Promise<void> {
  return apiClient.post<void>(`${BASE}/reset-password`, { token, password });
}

export function verifyEmail(token: string): Promise<void> {
  return apiClient.post<void>(`${BASE}/verify-email`, { token });
}

export function resendVerification(email: string): Promise<void> {
  return apiClient.post<void>(`${BASE}/resend-verification`, { email });
}

export function changePassword(
  accessToken: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  return apiClient.post<void>(
    `${BASE}/change-password`,
    { current_password: currentPassword, new_password: newPassword },
    { accessToken },
  );
}
