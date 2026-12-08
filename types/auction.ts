export type AuctionStatus = "upcoming" | "live" | "ended";

export type RoomAccess = "open" | "invite_only";

export interface Auction {
  id: string;
  property_id: string;
  title: string;
  address: string;
  category_id: string;
  category_name: string;
  image_url: string | null;
  status: AuctionStatus;
  starts_at: string;
  ends_at: string;
  ended_at: string | null;
  opening_bid: string;
  reserve_price: string;
  current_bid: string | null;
  minimum_bid: string;
  increments: string[];
  room_access: RoomAccess;
  /** "sealed": a blind-bid room, one hidden bid each (Kevin, Q32). */
  bid_format?: "open" | "sealed";
  token_percent: string;
  bidder_count: number;
  /** The seller's own auctions: how many different buyers opened the room. */
  viewers?: number;
  winner_id: string | null;
  winner_name: string | null;
  /** Anti-sniping resets so far (the window drops to 15 s after 10: sudden death). */
  overtime_count?: number;
  /** Frozen (clock stopped, no bids) since this moment, after an outage or by staff. */
  paused_at?: string | null;
  /** Bidding reopens at this moment after a freeze (the warm-up). */
  bidding_resumes_at?: string | null;
  /** Closed without a sale: the reserve wasn't reached, nobody bid, or staff ended it. */
  no_sale_reason?: "reserve_not_met" | "no_bids" | "ended_by_staff" | null;
  /** The Climax Arena's state; sent with the room (single auction), not with lists. */
  arena?: ArenaState;
}

export interface ArenaContender {
  bidder_id: string;
  /** Anonymized, e.g. "Black Member #09" or "Collector #42". */
  label: string;
  amount: string;
  leading: boolean;
}

export interface ArenaState {
  /** The arena opens when this many seconds are left. */
  window_s: number;
  /** Exactly two (leader first) when the standoff is on, else empty. */
  contenders: ArenaContender[];
  overtime_window_s: number;
  sudden_death: boolean;
  /** Price rise since the arena opened, and the rise that fills the meter (both in %). */
  war: { rise_pct: number; target_pct: number; unlocked: boolean; fee_cap_usd: number };
  last_bid: { id: string; bidder_id: string; lightning: boolean } | null;
  lightning_bidders: string[];
  lightning_discount_pct: number;
  /** The winner's buyer's premium discount at the current price, and the most it can reach (%). */
  premium_discount?: { pct: number; max_pct: number };
  /** Crowd counter and reactions are on for this lot (worth at least the house's threshold). */
  crowd: boolean;
}

export interface AuctionPage {
  items: Auction[];
  total: number;
  page: number;
  size: number;
}

export interface CreateAuctionRequest {
  property_id: string;
  starts_at: string;
  ends_at: string;
  opening_bid: string;
  reserve_price: string;
  increments: string[];
  room_access?: RoomAccess;
  bid_format?: "open" | "sealed";
}

export interface UpdateAuctionRequest {
  ends_at?: string;
  reserve_price?: string;
  room_access?: RoomAccess;
  increments?: string[];
}

export interface ListAuctionsParams {
  page?: number;
  size?: number;
  status?: AuctionStatus;
}

export type AuctionSocketMessageType = "snapshot" | "bid" | "updated" | "ended" | "paused" | "resumed";

/** A silent reaction someone in the room sent (floats up the screen). */
export type ArenaEmote = "sparkle" | "gavel";

export interface AuctionSocketMessage {
  type: AuctionSocketMessageType;
  auction: Auction;
}