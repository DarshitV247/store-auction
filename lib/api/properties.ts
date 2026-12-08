import { apiClient } from "@/lib/api/client";
import type {
  CreatePropertyRequest,
  ListPropertiesParams,
  Property,
  PropertyPage,
  PurchaseRequest,
  UpdatePropertyRequest,
  VoteRequest,
} from "@/types/property";

const BASE = "/api/v1/properties";

export function listProperties(accessToken: string, params: ListPropertiesParams = {}): Promise<PropertyPage> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.size) query.set("size", String(params.size));
  if (params.search) query.set("search", params.search);
  if (params.category_id) query.set("category_id", params.category_id);
  if (params.status) query.set("status", params.status);
  if (params.min_price) query.set("min_price", String(params.min_price));
  if (params.max_price) query.set("max_price", String(params.max_price));
  if (params.boosted_first) query.set("boosted_first", "true");

  const queryString = query.toString();
  return apiClient.get<PropertyPage>(`${BASE}${queryString ? `?${queryString}` : ""}`, { accessToken });
}

/**
 * Every matching lot, not just the first page: the API caps a page at 100, so read the first page
 * for the total and fetch the rest together. Buyers browse the whole marketplace (every super
 * admin's lots), which is well past one page.
 */
export async function listAllProperties(
  accessToken: string,
  params: Omit<ListPropertiesParams, "page" | "size"> = {},
): Promise<Property[]> {
  const size = 100;
  const first = await listProperties(accessToken, { ...params, page: 1, size });
  const pages = Math.ceil(first.total / size);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => listProperties(accessToken, { ...params, page: i + 2, size })),
  );
  return [first, ...rest].flatMap((page) => page.items);
}

export function listPublicProperties(
  params: {
    page?: number;
    size?: number;
    search?: string;
    category_id?: string;
  } = {},
  // Signed in, the list also carries what the member's VIP tier unlocks (First Look lots).
  accessToken?: string | null,
): Promise<PropertyPage> {
  const query = new URLSearchParams();

  if (params.page) query.set("page", String(params.page));
  if (params.size) query.set("size", String(params.size));
  if (params.search) query.set("search", params.search);
  if (params.category_id) query.set("category_id", params.category_id);

  const queryString = query.toString();

  return apiClient.get<PropertyPage>(
    `${BASE}/public${queryString ? `?${queryString}` : ""}`,
    { accessToken },
  );
}

/** Signed in, a member also opens the lots their VIP tier unlocks (First Look, Private Salon). */
export function getPublicProperty(propertyId: string, accessToken?: string | null): Promise<Property> {
  return apiClient.get<Property>(`${BASE}/public/${propertyId}`, { accessToken });
}

export function getProperty(accessToken: string, propertyId: string): Promise<Property> {
  return apiClient.get<Property>(`${BASE}/${propertyId}`, { accessToken });
}

export function createProperty(accessToken: string, payload: CreatePropertyRequest): Promise<Property> {
  return apiClient.post<Property>(BASE, payload, { accessToken });
}

export function updateProperty(
  accessToken: string,
  propertyId: string,
  payload: UpdatePropertyRequest,
): Promise<Property> {
  return apiClient.patch<Property>(`${BASE}/${propertyId}`, payload, { accessToken });
}

export function purchaseProperty(
  accessToken: string,
  propertyId: string,
  payload: PurchaseRequest,
): Promise<Property> {
  return apiClient.post<Property>(`${BASE}/${propertyId}/purchase`, payload, { accessToken });
}

/** Seller: move an auction item whose auction ended unsold back to the buy-now catalogue. */
export function moveToBuyNow(accessToken: string, propertyId: string): Promise<Property> {
  return apiClient.post<Property>(`/api/v1/seller/listings/${propertyId}/sale-mode`, { sale_mode: "buy_now" }, { accessToken });
}

export function voteOnProperty(
  accessToken: string,
  propertyId: string,
  payload: VoteRequest,
): Promise<Property> {
  return apiClient.post<Property>(`${BASE}/${propertyId}/votes`, payload, { accessToken });
}

export function addPropertyImage(
  accessToken: string,
  propertyId: string,
  imageUrl: string,
): Promise<Property> {
  return apiClient.post<Property>(`${BASE}/${propertyId}/images`, { image_url: imageUrl }, { accessToken });
}

export function removePropertyImage(
  accessToken: string,
  propertyId: string,
  imageId: string,
): Promise<Property> {
  return apiClient.delete<Property>(`${BASE}/${propertyId}/images/${imageId}`, { accessToken });
}

export function deleteProperty(accessToken: string, propertyId: string): Promise<void> {
  return apiClient.delete<void>(`${BASE}/${propertyId}`, { accessToken });
}