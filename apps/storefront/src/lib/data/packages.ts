'use server';

import { revalidatePath } from 'next/cache';

import { getAuthHeaders } from './cookies';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type PackageItem = {
  id: string;
  kind: 'flight' | 'hotel' | 'service' | 'custom';
  title: string;
  title_ar?: string | null;
  provider_name?: string | null;
  service_type?: string;
  pricing_unit?: string;
  unit_cost: number;
  details?: Record<string, unknown>;
};

export type AgentPackage = {
  id: string;
  title: string | null;
  title_ar: string | null;
  description: string | null;
  description_ar: string | null;
  origin_country: string | null;
  origin_city: string | null;
  departure_date: string | null;
  return_date: string | null;
  nights_makkah: number;
  nights_madinah: number;
  trip_type: TripType;
  hajj_year: number | null;
  hajj_details: HajjDetails | null;
  price_per_person: number | null;
  seats_total: number;
  seats_sold: number;
  seats_left: number;
  lead_seller_id: string | null;
  lead_provider_name?: string | null;
  items: PackageItem[];
  cost_reference: number;
  // Departments' prices: per traveller, and fixed for the whole group.
  cost: { per_person: number; fixed: number };
  // Fixed when the package was published (cost of one seat).
  cost_per_seat: number | null;
  status: 'draft' | 'submitted' | 'accepted' | 'rejected' | 'published' | 'unpublished' | 'closed';
  featured: boolean;
  provider_note: string | null;
};

export type TripType = 'umrah' | 'hajj';
export type HajjClass = 'economy' | 'standard' | 'premium' | 'vip';
export type HajjDetails = { class?: HajjClass | null; mina_camp?: string | null; shifting?: boolean | null; nights_aziziyah?: number | null };
// Expected Hajj days (Umm al-Qura), confirmed by the moon sighting.
export type HajjSeason = { year: number; hijri: number; start: string; arafah: string; end: string };

export type PublicPackage = {
  id: string;
  title: string;
  title_ar: string | null;
  description: string | null;
  description_ar: string | null;
  agency_name: string | null;
  origin_country: string | null;
  origin_city: string | null;
  departure_date: string | null;
  return_date: string | null;
  nights_makkah: number;
  nights_madinah: number;
  trip_type: TripType;
  hajj_year: number | null;
  hajj_details: HajjDetails | null;
  hajj_season: HajjSeason | null;
  price_per_person: number;
  currency_code: string;
  seats_left: number;
  featured: boolean;
  bookable?: boolean;
  includes: { kind: string; service_type: string | null; title: string; title_ar: string | null; provider_name: string | null; details: Record<string, unknown> }[];
};

export type PackageBooking = {
  id: string;
  package_id: string;
  package_title: string | null;
  travellers: number;
  lead_name: string;
  email: string | null;
  phone: string | null;
  nationality: string | null;
  notes: string | null;
  total: number;
  currency_code: string;
  payment_method: 'card' | 'bank_transfer';
  payment_status: 'unpaid' | 'submitted' | 'confirmed' | 'rejected';
  payment_reference: string | null;
  status: 'pending' | 'confirmed' | 'assigned' | 'in_progress' | 'documents' | 'with_provider' | 'completed' | 'cancelled';
  admin_note: string | null;
  agent_note?: string | null;
  created_at: string;
};

type Bag = { pieces: number | null; kg: number | null } | null;

/** One fare option on a flight (Basic, Value...). Its token is the signed price. */
export type FlightFare = {
  id: string;
  family: string | null;
  total: number;
  per_adult: number;
  per_child: number | null;
  per_infant: number | null;
  currency: string;
  refundable: boolean;
  changeable: boolean;
  cabin_bag: Bag;
  checked_bag: Bag;
  seats_left: number | null;
  offer_token: string;
};

export type FlightSegment = {
  from: string; from_name: string | null; to: string; to_name: string | null; departs: string; arrives: string;
  minutes: number | null; airline: string | null; airline_code: string | null; airline_logo: string | null; flight_number: string;
};

export type FlightLeg = {
  direction: 'OUTBOUND' | 'INBOUND';
  from: string; to: string; departs: string; arrives: string; minutes: number | null;
  stops: number; via: string[]; day_change: number; segments: FlightSegment[];
};

/** A round trip: outbound and return legs, and up to four fare options. */
export type Flight = {
  id: string;
  airlines: { code: string; name: string; logo: string | null }[];
  duration_minutes: number | null;
  legs: FlightLeg[];
  fares: FlightFare[];
};

export type FlightQuery = { origin: string; destination: string; depart: string; return: string; adults: number; children: number; infants: number };

export type ActionResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<ActionResult<T>> {
  const auth = init.auth === false ? {} : await getAuthHeaders().catch(() => ({}));
  if (init.auth !== false && init.auth !== undefined && !('authorization' in auth)) {
    return { ok: false, error: 'auth' };
  }
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: init.method ?? 'GET',
      cache: 'no-store',
      headers: { 'content-type': 'application/json', 'x-publishable-api-key': PUBLISHABLE_KEY, ...auth },
      body: init.body === undefined ? undefined : JSON.stringify(init.body)
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401) return { ok: false, error: 'auth' };
    if (!res.ok) return { ok: false, error: json?.message ?? `Request failed (${res.status})` };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/* ── Agencies ─────────────────────────────────────────────────────────── */

/** Round trips only (an Umrah visa needs a return ticket). */
export async function searchFlights(q: FlightQuery) {
  return api<{ flights: Flight[]; count: number; adults: number; children: number; infants: number }>('/store/flights/search', { method: 'POST', body: q, auth: true });
}


/** Services by listing; flights and hotels by the signed offer from search (the server sets the price). */
export async function addToPackage(item: { kind: 'service'; listing_id: string } | { kind: 'flight' | 'hotel'; offer_token: string; title?: string }) {
  const r = await api<{ package: AgentPackage; added: boolean }>('/store/agent/packages/draft/items', { method: 'POST', body: item, auth: true });
  if (r.ok) revalidatePath('/[locale]/agent/package', 'page');
  return r.ok ? { ok: true as const, data: { added: r.data.added, count: r.data.package.items.length } } : r;
}

export async function getDraftPackage() {
  const r = await api<{ package: AgentPackage | null }>('/store/agent/packages/draft', { auth: true });
  return r.ok ? r.data.package : null;
}

export async function getAgentPackage(id: string) {
  const r = await api<{ package: AgentPackage }>(`/store/agent/packages/${id}`, { auth: true });
  return r.ok ? r.data.package : null;
}

export async function listAgentPackages() {
  return api<{ packages: AgentPackage[] }>('/store/agent/packages', { auth: true });
}

export async function listAgentProviders() {
  const r = await api<{ providers: { id: string; name: string; department?: string | null; department_ar?: string | null }[] }>('/store/agent/providers', { auth: true });
  return r.ok ? r.data.providers : [];
}

export async function updateAgentPackage(id: string, body: Record<string, unknown>) {
  const r = await api<{ package: AgentPackage }>(`/store/agent/packages/${id}`, { method: 'POST', body, auth: true });
  revalidatePath('/[locale]/agent/package', 'page');
  revalidatePath('/[locale]/agent/packages', 'page');
  return r;
}

export async function deleteAgentPackage(id: string) {
  const r = await api(`/store/agent/packages/${id}`, { method: 'DELETE', auth: true });
  revalidatePath('/[locale]/agent/packages', 'page');
  return r;
}

export type AgentSale = {
  id: string;
  package_title: string | null;
  lead_name: string;
  email: string | null;
  phone: string | null;
  nationality: string | null;
  travellers: number;
  price_per_person: number;
  total: number;
  agency_profit: number | null;
  profit_credited: boolean;
  currency_code: string;
  payment_method: 'card' | 'bank_transfer';
  payment_status: 'unpaid' | 'submitted' | 'confirmed' | 'rejected';
  status: string;
  confirmed_at: string | null;
  created_at: string;
};

export async function listAgentBookings() {
  return api<{ bookings: AgentSale[] }>('/store/agent/bookings', { auth: true });
}

export type AgentPurchase = {
  id: string;
  package_id: string;
  package_title: string | null;
  agency_name: string | null;
  items: PackageItem[];
  travellers: number;
  group_name: string | null;
  departure_date: string | null;
  return_date: string | null;
  cost_total: number;
  currency_code: string;
  payment_method: 'wallet' | 'bank_transfer';
  payment_status: 'unpaid' | 'submitted' | 'confirmed' | 'rejected';
  payment_reference: string | null;
  bank_name: string | null;
  status: 'pending' | 'paid' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  admin_note: string | null;
  paid_at: string | null;
  created_at: string;
};

export type BankAccount = { bank_name: string; account_name: string; iban: string; account_number: string };

export async function purchasePackage(id: string, body: { travellers: number; payment_method: 'wallet' | 'bank_transfer'; group_name?: string | null }) {
  const r = await api<{ purchase: AgentPurchase; bank_accounts: BankAccount[] }>(`/store/agent/packages/${id}/purchase`, { method: 'POST', body, auth: true });
  if (r.ok) {
    revalidatePath('/[locale]/agent', 'layout');
  }
  return r;
}

export async function listAgentPurchases() {
  return api<{ purchases: AgentPurchase[] }>('/store/agent/purchases', { auth: true });
}

export async function getAgentPurchase(id: string) {
  return api<{ purchase: AgentPurchase; bank_accounts: BankAccount[]; progress: { id: string; status: string; items: string[] }[] }>(`/store/agent/purchases/${id}`, { auth: true });
}

export async function purchaseAction(id: string, body: { action: 'bank_transfer'; bank_name: string; reference: string } | { action: 'cancel' }) {
  const r = await api<{ purchase: AgentPurchase }>(`/store/agent/purchases/${id}`, { method: 'POST', body, auth: true });
  if (r.ok) revalidatePath('/[locale]/agent', 'layout');
  return r;
}

export type AgentDashboard = {
  wallet_balance: number;
  sales: { bookings: number; travellers: number; revenue: number; profit: number; awaiting_payment: number; by_month: { month: string; sales: number; revenue: number; profit: number }[] };
  purchases: { count: number; travellers: number; spent: number; awaiting_payment: number };
  packages: { draft: number; published: number; unpublished: number; seats_sold: number };
};

export async function getAgentDashboard() {
  return api<AgentDashboard>('/store/agent/dashboard', { auth: true });
}

export async function listPackages(params: { type?: string; country?: string; city?: string; q?: string; sort?: string } = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
  const r = await api<{ packages: PublicPackage[]; count: number; origins: Record<string, string[]>; types: Record<TripType, number> }>(`/store/packages?${qs}`, { auth: false });
  return r.ok ? r.data : { packages: [], count: 0, origins: {}, types: { umrah: 0, hajj: 0 } };
}

export async function getPackage(id: string) {
  const r = await api<{ package: PublicPackage; payment: { card: boolean; bank_transfer: boolean } }>(`/store/packages/${id}`, { auth: false });
  return r.ok ? r.data : null;
}

export async function createBooking(packageId: string, body: Record<string, unknown>) {
  return api<{ booking: PackageBooking }>(`/store/packages/${packageId}/bookings`, { method: 'POST', body, auth: true });
}

export async function getBooking(id: string) {
  const r = await api<{ booking: PackageBooking; bank_accounts: { bank_name: string; account_name: string; iban: string; account_number: string }[] }>(`/store/package-bookings/${id}`, { auth: true });
  return r.ok ? r.data : null;
}

export async function listMyBookings() {
  const r = await api<{ bookings: PackageBooking[] }>('/store/package-bookings', { auth: true });
  return r.ok ? r.data.bookings : null;
}

export async function bookingAction(id: string, body: { action: 'card_intent' } | { action: 'card_confirm' } | { action: 'moyasar_confirm'; payment_id: string } | { action: 'cancel' } | { action: 'bank_transfer'; bank_name: string; reference: string }) {
  const r = await api<{ booking?: PackageBooking; client_secret?: string }>(`/store/package-bookings/${id}`, { method: 'POST', body, auth: true });
  if (r.ok && body.action !== 'card_intent') revalidatePath('/[locale]/packages/bookings/[id]', 'page');
  return r;
}
