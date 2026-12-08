import type { JewelleryValuation } from "@/types/valuation";
export type PropertyStatus = "draft" | "published" | "sold" | "rejected";
export type EditablePropertyStatus = "draft" | "published";
export type PaymentMethod = "token" | "full";
export type ApproverSeat = "director" | "appraiser" | "legal_finance";
export interface PropertyVote {
  /** Null when the vote came from a configured approval panel member rather than a role seat. */
  seat: ApproverSeat | null;
  voter_id: string;
  voter_name: string;
  approved: boolean;
  decided_at: string;
}
export interface PropertyImage {
  id: string;
  image_url: string;
  sort_order: number;
}
export interface Property {
  id: string;
  title: string;
  address: string;
  category_id: string;
  category_name: string;
  status: PropertyStatus;
  reserve_price: string;
  description: string | null;
  image_url: string | null;
  model_url: string | null;
  /** Optional listing video. */
  video_url: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area_sqft: number | null;
  seller_id: string | null;
  seller_name: string | null;
  buyer_id: string | null;
  payment_method: PaymentMethod | null;
  paid_amount: string | null;
  purchased_at: string | null;
  votes: PropertyVote[];
  images: PropertyImage[];
  custom_fields: Record<string, string> | null;
  /** Backend metal valuation for jewellery lots. A reference only — the price is reserve_price. */
  metal_valuation?: JewelleryValuation | null;
  /** "buy_now": a product in the catalogue; "auction": sold only through its auction. */
  sale_mode: "buy_now" | "auction";
  /** From the listing's documents: a certificate on file, ownership/provenance papers, or none. */
  authentication?: "certified" | "documented" | "none";
  /** Seller's own listings: questions from the auction house, in all and waiting for an answer. */
  info_requests?: number;
  open_info_requests?: number;
  /** Seller's own listings: how many different buyers opened the lot. */
  viewers?: number;
  /** Open to influencers, and the commission (percent of the sale) they earn. */
  influencer_commission_enabled: boolean;
  influencer_commission_percent: string | null;
  /** Above 10%: waits for the Marketing Director (11-20%) or a C-level executive (above 20%). */
  commission_status?: "none" | "pending" | "approved" | "rejected";
  /** Members only until then (First Look, buyer tier 1+). */
  first_look_until?: string | null;
  /** When the buyer clicked "I received it" (seller and staff listing pages). */
  received_at?: string | null;
  /** A seller's ad boost is running (only on a list asked for with boosted_first). */
  boosted?: boolean;
  /** In the Private Salon (buyer tier 4+), not the public catalogue. */
  salon?: boolean;
  /** "sovereign": bought by a tier 7 pre-emption. */
  acquired_via?: string | null;
  /** The auction house (super admin id) the listing is with. */
  tenant_id?: string | null;
  /** Auction items: their latest auction, and whether it is still open. */
  auction_id: string | null;
  auction_open: boolean;
  created_at: string;
}
export interface PropertyPage {
  items: Property[];
  total: number;
  page: number;
  size: number;
}
export interface CreatePropertyRequest {
  title: string;
  address: string;
  category_id: string;
  reserve_price: string;
  description?: string | null;
  image_url?: string | null;
  model_url?: string | null;
  video_url?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  area_sqft?: number | null;
  custom_fields?: Record<string, string> | null;
  /** Sellers: the auction house (one that approved them) the listing is submitted to. */
  tenant_id?: string | null;
  /** Optional: open the listing to influencers with this commission (percent of the sale). */
  influencer_commission_enabled?: boolean;
  influencer_commission_percent?: string | null;
}
export interface UpdatePropertyRequest {
  title?: string;
  address?: string;
  category_id?: string;
  status?: EditablePropertyStatus;
  reserve_price?: string;
  description?: string | null;
  image_url?: string | null;
  model_url?: string | null;
  /** "" removes the video. */
  video_url?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  area_sqft?: number | null;
  custom_fields?: Record<string, string> | null;
}
export interface PurchaseRequest {
  method: PaymentMethod;
  /** An influencer's promo code (discount + credit) or referral code (credit only). */
  code?: string | null;
  /** The lot's add-ons (warranties...) the buyer ticked, paid with it. */
  addon_ids?: string[];
  /** The wallet PIN (money leaves the wallet). */
  pin?: string;
  /** Delivery address and contact, printed on the invoice. */
  contact: {
    full_name: string;
    email: string;
    phone: string;
    address_line1: string;
    address_line2?: string | null;
    city: string;
    state?: string | null;
    postal_code: string;
    country: string;
  };
}
export interface VoteRequest {
  approved: boolean;
}
export interface ListPropertiesParams {
  page?: number;
  size?: number;
  search?: string;
  category_id?: string;
  status?: PropertyStatus;
  min_price?: number;
  max_price?: number;
  boosted_first?: boolean;
}