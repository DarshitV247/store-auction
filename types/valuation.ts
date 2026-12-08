// Jewellery metal valuation. Rates and purity factors live on the backend only; the seller sends
// a material, a purity label and weights, and gets the backend's figure back.

export interface JewelleryValuation {
  available: boolean;
  reason: string | null;
  message: string | null;
  material: string | null;
  metal?: string | null;
  metal_name?: string | null;
  purity?: string | null;
  purity_factor?: string | null;
  weight_grams?: string | null;
  weight_basis?: "net" | "gross" | null;
  is_estimate?: boolean;
  currency: string;
  price_per_gram?: string | null;
  rate_source?: "live" | "cached" | "manual" | null;
  rate_updated_at?: string | null;
  is_stale?: boolean;
  metal_value?: string | null;
  calculated_at: string;
}

export interface ValuationEstimateRequest {
  material: string;
  purity?: string | null;
  gross_weight?: string | null;
  net_weight?: string | null;
}

export interface MaterialOption {
  label: string;
  metal: string | null;
  valuation_supported: boolean;
  purities: string[];
  purity_required: boolean;
}

export interface ValuationOptions {
  currency: string;
  metal_type_field: string;
  purity_field: string;
  gross_weight_field: string;
  net_weight_field: string;
  materials: MaterialOption[];
}

// --- Super admin ---------------------------------------------------------------------------------

export interface MetalPurity {
  id: string | null;
  metal: string;
  label: string;
  factor: string;
  active: boolean;
  sort_order: number;
}

export interface MetalMarketQuote {
  quote_price: string;
  quote_currency: string;
  quote_unit: string;
  price_per_gram: string;
  provider_updated_at: string | null;
  fetched_at: string;
  source: string;
  is_stale: boolean;
}

export interface MetalEffectiveRate {
  currency: string;
  price_per_gram: string;
  source: "live" | "cached" | "manual";
  updated_at: string | null;
  is_stale: boolean;
  exchange_rate: string | null;
}

export interface MetalRate {
  metal: string;
  name: string;
  api_symbol: string | null;
  has_market_rate: boolean;
  enabled: boolean;
  override_enabled: boolean;
  override_price_per_gram: string | null;
  config_updated_at: string | null;
  market: MetalMarketQuote | null;
  market_error: string | null;
  effective: MetalEffectiveRate | null;
  effective_error: string | null;
  purities: MetalPurity[];
}

export interface MetalRatesOverview {
  currency: string;
  provider: string;
  cache_seconds: number;
  max_stale_hours: number;
  metals: MetalRate[];
}

export interface UpdateMetalRateRequest {
  enabled?: boolean;
  override_enabled?: boolean;
  override_price_per_gram?: string | null;
}

export interface CreatePurityRequest {
  label: string;
  karat?: string | null;
  fineness?: string | null;
}

export interface UpdatePurityRequest {
  label?: string;
  active?: boolean;
  sort_order?: number;
}

export interface MetalRateSnapshot {
  id: string;
  metal: string;
  source: string;
  quote_currency: string;
  quote_price: string;
  quote_unit: string;
  price_per_gram: string;
  provider_updated_at: string | null;
  fetched_at: string;
}

export interface MetalRateAuditEntry {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  metal: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}
