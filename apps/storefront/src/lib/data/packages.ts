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
  price_per_person: number | null;
  seats_total: number;
  seats_sold: number;
  seats_left: number;
  lead_seller_id: string | null;
  lead_provider_name?: string | null;
  items: PackageItem[];
  cost_reference: number;
  status: 'draft' | 'submitted' | 'accepted' | 'rejected' | 'published' | 'unpublished' | 'closed';
  featured: boolean;
  provider_note: string | null;
};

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
  price_per_person: number;
  currency_code: string;
  seats_left: number;
  featured: boolean;
  bookable?: boolean;
  source?: "agency" | "provider";
  package_type?: string | null;
  travel_from?: string | null;
  travel_until?: string | null;
  cancellation_policy?: string | null;
  cancellation_policy_ar?: string | null;
  travel_window?: { from: string; until: string } | null;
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
  status: 'pending' | 'confirmed' | 'documents' | 'with_provider' | 'completed' | 'cancelled';
  admin_note: string | null;
  agent_note?: string | null;
  created_at: string;
};

export type Flight = {
  id: string;
  total: number;
  per_adult: number;
  per_child: number | null;
  per_infant: number | null;
  currency: string;
  duration_minutes: number | null;
  refundable: boolean;
  checked_bag: boolean;
  segments: {
    direction: string; from: string; from_name: string; to: string; to_name: string; departs: string; arrives: string;
    airline: string | null; airline_logo: string | null; flight_number: string; stops: number; minutes: number | null;
  }[];
};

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

export async function searchFlights(q: { origin: string; destination: string; depart: string; return?: string; adults: number; children: number; infants: number }) {
  return api<{ flights: Flight[]; count: number; adults: number; children: number; infants: number }>('/store/flights/search', { method: 'POST', body: q, auth: true });
}

export async function addToPackage(item: { kind: 'service'; listing_id: string } | { kind: 'flight' | 'hotel' | 'custom'; title: string; provider_name?: string | null; unit_cost: number; details?: Record<string, string | number | boolean | null> }) {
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
  const r = await api<{ providers: { id: string; name: string }[] }>('/store/agent/providers', { auth: true });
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

export async function listAgentBookings() {
  return api<{ bookings: PackageBooking[] }>('/store/agent/bookings', { auth: true });
}

export async function updateAgentBooking(id: string, status: 'documents' | 'with_provider', agent_note?: string) {
  const r = await api(`/store/agent/bookings/${id}`, { method: 'POST', body: { status, agent_note: agent_note || undefined }, auth: true });
  revalidatePath('/[locale]/agent/bookings', 'page');
  return r;
}

/* ── Customers ────────────────────────────────────────────────────────── */

export async function listPackages(params: { country?: string; city?: string; q?: string; sort?: string } = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
  const r = await api<{ packages: PublicPackage[]; count: number; origins: Record<string, string[]> }>(`/store/packages?${qs}`, { auth: false });
  return r.ok ? r.data : { packages: [], count: 0, origins: {} };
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

export async function bookingAction(id: string, body: { action: 'card_intent' } | { action: 'card_confirm' } | { action: 'cancel' } | { action: 'bank_transfer'; bank_name: string; reference: string }) {
  const r = await api<{ booking?: PackageBooking; client_secret?: string }>(`/store/package-bookings/${id}`, { method: 'POST', body, auth: true });
  if (r.ok && body.action !== 'card_intent') revalidatePath('/[locale]/packages/bookings/[id]', 'page');
  return r;
}
