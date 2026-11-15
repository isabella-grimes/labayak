import 'server-only';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type ServiceType = {
  id: string;
  handle: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  description_ar: string | null;
  icon: string | null;
};

export type MarketplaceService = {
  id: string;
  type: string;
  title: string;
  title_ar: string | null;
  description: string | null;
  description_ar: string | null;
  details: Record<string, unknown>;
  fee: number;
  currency_code: string;
  pricing_unit: string;
  provider: { name: string | null; managed: boolean; logo: string | null };
};

export type MarketplaceStats = { providers: number; services: number; service_types: number; agencies: number };

/** Live data straight from the backend the admin panel manages; never cached stale. */
async function get<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      cache: 'no-store',
      headers: { 'x-publishable-api-key': PUBLISHABLE_KEY }
    });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function listServiceTypes() {
  return (await get<{ service_types: ServiceType[] }>('/store/service-types', { service_types: [] })).service_types;
}

export async function getMarketplaceStats() {
  return (await get<{ stats: MarketplaceStats | null }>('/store/marketplace/stats', { stats: null })).stats;
}

export async function listMarketplaceServices(params: { type?: string; q?: string; limit?: number } = {}) {
  const qs = new URLSearchParams();
  if (params.type) qs.set('type', params.type);
  if (params.q) qs.set('q', params.q);
  if (params.limit) qs.set('limit', String(params.limit));
  return get<{ services: MarketplaceService[]; count: number }>(`/store/services?${qs}`, { services: [], count: 0 });
}

export const vendorSignupUrl = () => process.env.NEXT_PUBLIC_VENDOR_URL || 'http://localhost:7001/seller/register';

export type SiteConfig = { payment_providers: string[] | null; hotels_enabled: boolean; flights_enabled: boolean };

/** What this site offers right now, as set in Admin → Integrations. */
export async function getSiteConfig(): Promise<SiteConfig> {
  return get<SiteConfig>('/store/site-config', { payment_providers: null, hotels_enabled: true, flights_enabled: false });
}
