// The salerooms a visitor can ask private admission to (landing page). Shared by the form and the
// server, which only accepts these.
export const SALEROOM_INTERESTS = [
  "High Jewellery & Gemstones",
  "Watches & Timepieces",
  "Carpets & Rugs",
  "Japanese Vintage Cards",
  "Every saleroom",
] as const;
export type SaleroomInterest = (typeof SALEROOM_INTERESTS)[number];

/** Guests who left their details in Provenix AI are filed under this "interest". */
export const AI_CHAT_INTEREST = "Provenix AI chat";

/** Messages sent from the Contact page are filed under this "interest". */
export const CONTACT_FORM_INTEREST = "Contact form";

export type WebsiteLeadStatus = "new" | "contacted" | "closed";
