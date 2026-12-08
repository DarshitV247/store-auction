import { apiClient } from "@/lib/api/client";
import { visitorId } from "@/lib/tracking/visitor";
import type { SaleroomInterest, WebsiteLeadStatus } from "@/lib/websiteLeads";

export interface WebsiteLead {
  id: string;
  email: string;
  interest: string;
  source: string;
  /** The visitor's browser (Website Visitors), when known. */
  visitor_id: string | null;
  /** Their account, if they were signed in. */
  user_id: string | null;
  user_name: string | null;
  /** Guests who left their details in Provenix AI: their name, phone and what they asked. */
  full_name?: string | null;
  phone?: string | null;
  message?: string | null;
  status: WebsiteLeadStatus;
  /** They used the unsubscribe link: no more emails can be sent to them. */
  unsubscribed_at: string | null;
  replies: number;
  last_reply_at: string | null;
  /** Emails this lead sent back: all of them (read or not), and the ones nobody has opened yet. */
  total_replies?: number;
  unread_replies?: number;
  created_at: string;
}

export interface WebsiteLeadReply {
  id: string;
  subject: string;
  message: string;
  /** Whether the email was handed to the mail server. */
  emailed: boolean;
  author_name: string | null;
  created_at: string;
}

/** Landing page: ask for private saleroom admission (public). */
export function requestAdmission(email: string, interest: SaleroomInterest): Promise<{ ok: boolean }> {
  return apiClient.post<{ ok: boolean }>(
    "/api/v1/public/website-leads",
    { email, interest },
    { headers: { "X-Visitor-Id": visitorId() } },
  );
}

export function listWebsiteLeads(
  accessToken: string,
  params: { status?: WebsiteLeadStatus; interest?: string; search?: string; page?: number; size?: number } = {},
): Promise<{ items: WebsiteLead[]; total: number; counts: Record<WebsiteLeadStatus, number>; page: number; size: number }> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const qs = q.toString();
  return apiClient.get(`/api/v1/agency/leads${qs ? `?${qs}` : ""}`, { accessToken });
}

export function listLeadReplies(accessToken: string, leadId: string): Promise<{ items: WebsiteLeadReply[] }> {
  return apiClient.get(`/api/v1/agency/leads/${leadId}/replies`, { accessToken });
}

export function replyToLead(
  accessToken: string,
  leadId: string,
  payload: { subject: string; message: string },
): Promise<{ emailed: boolean }> {
  return apiClient.post(`/api/v1/agency/leads/${leadId}/reply`, payload, { accessToken });
}

export function setLeadStatus(accessToken: string, leadId: string, status: WebsiteLeadStatus): Promise<void> {
  return apiClient.patch(`/api/v1/agency/leads/${leadId}`, { status }, { accessToken });
}

// --- Email campaigns ------------------------------------------------------------------------

export interface LeadTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  /** How many leads it has reached. */
  sent: number;
  updated_at: string;
}

export interface LeadCampaign {
  id: string;
  subject: string;
  template_name: string | null;
  sender: string | null;
  status: "sending" | "done";
  sent: number;
  failed: number;
  queued: number;
  replies: number;
  created_at: string;
}

/** Chosen leads, or (no lead_ids) every lead matching the filter. */
export interface Audience {
  lead_ids?: string[] | null;
  status?: WebsiteLeadStatus | null;
  interest?: string | null;
}

export interface TimelineItem {
  /** "campaign": a template sent; "reply": a direct email from staff; "inbound": the lead's reply. */
  kind: "campaign" | "reply" | "inbound";
  id: string;
  at: string;
  subject: string | null;
  body: string | null;
  status: string;
  /** Template name, staff member, or the lead's address. */
  by: string | null;
}

export function listLeadTemplates(accessToken: string): Promise<{ items: LeadTemplate[] }> {
  return apiClient.get("/api/v1/agency/lead-templates", { accessToken });
}

export function saveLeadTemplate(
  accessToken: string,
  payload: { id?: string | null; name: string; subject: string; body: string },
): Promise<LeadTemplate> {
  return apiClient.post("/api/v1/agency/lead-templates", payload, { accessToken });
}

export function deleteLeadTemplate(accessToken: string, id: string): Promise<void> {
  return apiClient.delete(`/api/v1/agency/lead-templates/${id}`, { accessToken });
}

export function previewCampaign(
  accessToken: string,
  templateId: string,
  audience: Audience,
): Promise<{ will_send: number; already_sent: number; unsubscribed: number }> {
  return apiClient.post("/api/v1/agency/lead-campaigns/preview", { template_id: templateId, ...audience }, { accessToken });
}

export function sendCampaign(
  accessToken: string,
  templateId: string,
  audience: Audience,
): Promise<{ campaign_id: string | null; queued: number; already_sent: number; unsubscribed: number }> {
  return apiClient.post("/api/v1/agency/lead-campaigns", { template_id: templateId, ...audience }, { accessToken });
}

export function listLeadCampaigns(accessToken: string): Promise<{ items: LeadCampaign[] }> {
  return apiClient.get("/api/v1/agency/lead-campaigns", { accessToken });
}

/** Read the mailbox for lead replies now. */
export function checkLeadReplies(accessToken: string): Promise<{ ok: boolean; stored: number; error: string | null }> {
  return apiClient.post("/api/v1/agency/lead-inbox", {}, { accessToken });
}

export function leadTimeline(accessToken: string, leadId: string): Promise<{ items: TimelineItem[] }> {
  return apiClient.get(`/api/v1/agency/leads/${leadId}/timeline`, { accessToken });
}
