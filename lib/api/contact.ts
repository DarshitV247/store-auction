import { apiClient } from "@/lib/api/client";
import { visitorId } from "@/lib/tracking/visitor";

/** A message from the Contact page (a new lead for the agency). */
export function sendContactMessage(data: {
  full_name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
}): Promise<{ ok: boolean }> {
  return apiClient.post<{ ok: boolean }>("/api/v1/public/contact", data, {
    headers: { "X-Visitor-Id": visitorId() },
  });
}
