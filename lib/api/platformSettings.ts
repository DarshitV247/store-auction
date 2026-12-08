import { apiClient } from "@/lib/api/client";

const BASE = "/api/v1/settings";

export interface SessionSettings {
  session_timeout_minutes: number;
}

/** The inactivity timeout for the signed-in user's tenant (set by their Super Admin). */
export function getSessionSettings(accessToken: string): Promise<SessionSettings> {
  return apiClient.get<SessionSettings>(`${BASE}/session`, { accessToken });
}

export function updateSessionSettings(accessToken: string, minutes: number): Promise<SessionSettings> {
  return apiClient.patch<SessionSettings>(`${BASE}/session`, { session_timeout_minutes: minutes }, { accessToken });
}
