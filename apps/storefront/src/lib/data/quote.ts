'use server';

import { getAuthHeaders } from './cookies';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type QuoteFormState = { ok: boolean; error?: string } | null;

export type MyQuoteRequest = {
  id: string;
  trip_type?: 'umrah' | 'hajj';
  services: string[];
  travellers: number;
  status: 'new' | 'in_progress' | 'quoted' | 'closed';
  quoted_amount: number | null;
  currency_code: string;
  reply: string | null;
  created_at: string;
};

async function headers() {
  const auth = await getAuthHeaders().catch(() => ({}));
  return { 'content-type': 'application/json', 'x-publishable-api-key': PUBLISHABLE_KEY, ...auth };
}

export async function submitQuoteRequest(_prev: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  const text = (k: string) => String(formData.get(k) ?? '').trim();
  const services = formData.getAll('services').map(String);
  if (!text('name') || !text('email') || !services.length) {
    return { ok: false, error: 'missing' };
  }
  const body: Record<string, unknown> = {
    name: text('name'),
    email: text('email'),
    services,
    trip_type: text('trip_type') === 'hajj' ? 'hajj' : 'umrah',
    travellers: Number(text('travellers')) || 1
  };
  for (const k of ['phone', 'company_name', 'arrival_date', 'departure_date', 'nationality', 'notes', 'listing_id']) {
    if (text(k)) body[k] = text(k);
  }
  try {
    const res = await fetch(`${BACKEND_URL}/store/quote-requests`, {
      method: 'POST',
      cache: 'no-store',
      headers: await headers(),
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return { ok: false, error: json?.message ?? 'failed' };
    }
  } catch {
    return { ok: false, error: 'failed' };
  }
  return { ok: true };
}

/** The signed-in buyer's own requests, with Labayak's replies. */
export async function listMyQuoteRequests(): Promise<MyQuoteRequest[]> {
  const h = await headers();
  if (!('authorization' in h)) return [];
  try {
    const res = await fetch(`${BACKEND_URL}/store/quote-requests`, { cache: 'no-store', headers: h });
    if (!res.ok) return [];
    return (await res.json()).quote_requests ?? [];
  } catch {
    return [];
  }
}
