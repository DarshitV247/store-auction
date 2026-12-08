import { apiClient } from "@/lib/api/client";
import type {
  ArenaEmote,
  Auction,
  AuctionPage,
  CreateAuctionRequest,
  ListAuctionsParams,
  UpdateAuctionRequest,
} from "@/types/auction";

const BASE = "/api/v1/auctions";

export function listAuctions(accessToken: string, params: ListAuctionsParams = {}): Promise<AuctionPage> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.size) query.set("size", String(params.size));
  if (params.status) query.set("status", params.status);

  const queryString = query.toString();
  return apiClient.get<AuctionPage>(`${BASE}${queryString ? `?${queryString}` : ""}`, { accessToken });
}

/** Live auctions in their last 3 hours that this buyer can bid in, soonest first. */
export function listEndingSoon(accessToken: string): Promise<{ items: Auction[] }> {
  return apiClient.get<{ items: Auction[] }>(`${BASE}/ending-soon`, { accessToken });
}

export function getAuction(accessToken: string, auctionId: string): Promise<Auction> {
  return apiClient.get<Auction>(`${BASE}/${auctionId}`, { accessToken });
}

export function createAuction(accessToken: string, payload: CreateAuctionRequest): Promise<Auction> {
  return apiClient.post<Auction>(BASE, payload, { accessToken });
}

export function updateAuction(
  accessToken: string,
  auctionId: string,
  payload: UpdateAuctionRequest,
): Promise<Auction> {
  return apiClient.patch<Auction>(`${BASE}/${auctionId}`, payload, { accessToken });
}

export function endAuction(accessToken: string, auctionId: string): Promise<Auction> {
  return apiClient.post<Auction>(`${BASE}/${auctionId}/end`, undefined, { accessToken });
}

export function awardAuction(accessToken: string, auctionId: string, bidderId: string): Promise<Auction> {
  return apiClient.post<Auction>(`${BASE}/${auctionId}/award`, { bidder_id: bidderId }, { accessToken });
}

export function awardAuctionToHighest(accessToken: string, auctionId: string): Promise<Auction> {
  return apiClient.post<Auction>(`${BASE}/${auctionId}/award-highest`, undefined, { accessToken });
}

/** Staff: freeze a live auction (clock stopped, no bids). */
export function pauseAuction(accessToken: string, auctionId: string): Promise<Auction> {
  return apiClient.post<Auction>(`${BASE}/${auctionId}/pause`, undefined, { accessToken });
}

/** Staff: resume a paused auction (5 minute warm-up, then its remaining time plus 3 minutes). */
export function resumeAuction(accessToken: string, auctionId: string): Promise<Auction> {
  return apiClient.post<Auction>(`${BASE}/${auctionId}/resume`, undefined, { accessToken });
}

/**
 * The open lot page's ping, with how long its previous ping took (null for the first); returns how
 * many people are watching.
 */
export function checkInRoom(
  accessToken: string,
  auctionId: string,
  rttMs: number | null,
): Promise<{ watching: number }> {
  return apiClient.post<{ watching: number }>(`${BASE}/${auctionId}/presence`, { rtt_ms: rttMs }, { accessToken });
}

/** A silent reaction to everyone in the live room. */
export function sendReaction(accessToken: string, auctionId: string, emote: ArenaEmote): Promise<void> {
  return apiClient.post<void>(`${BASE}/${auctionId}/reactions`, { emote }, { accessToken });
}

export function deleteAuction(accessToken: string, auctionId: string): Promise<void> {
  return apiClient.delete<void>(`${BASE}/${auctionId}`, { accessToken });
}

export function listPublicAuctions(
  params: { page?: number; size?: number; status?: string } = {},
  // Signed in, the lobby also lists the auctions of First Look lots for members.
  accessToken?: string | null,
): Promise<AuctionPage> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.size) query.set("size", String(params.size));
  if (params.status) query.set("status", params.status);

  const queryString = query.toString();
  return apiClient.get<AuctionPage>(`${BASE}/public${queryString ? `?${queryString}` : ""}`, { accessToken });
}