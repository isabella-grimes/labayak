'use server';

import { revalidatePath } from 'next/cache';

import { getAuthHeaders } from './cookies';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type HotelCity = 'makkah' | 'madinah';

export type HotelSearchResult = {
  id: string;
  name: string;
  stars: number | null;
  rating: number | null;
  review_count: number | null;
  address: string | null;
  photo: string | null;
  distance_m: number;
  /** distance_m is to the Haram (Makkah, Madinah) or the city centre. */
  distance_to?: 'haram' | 'centre';
  from_price: number;
  /** Signed price to add this hotel to a package (approved agencies only). */
  offer_token?: string;
  currency: string;
  offers_count: number;
  free_cancellation: boolean;
  board_types: string[];
};

export type CancellationInfo = {
  refundable: boolean;
  policies: { after: string; timezone: string; fee: number; currency: string }[];
};

export type HotelOffer = {
  offer_id: string;
  total: number;
  currency: string;
  refundable: boolean;
  rooms: {
    occupancy_number: number;
    name: string;
    board: string;
    board_type: string;
    adults: number;
    children: number;
    cancellation: CancellationInfo;
  }[];
};

export type HotelDetails = {
  id: string;
  name: string;
  stars: number | null;
  rating: number | null;
  review_count: number | null;
  address: string | null;
  city: HotelCity | null;
  city_name?: string | null;
  distance_m: number | null;
  description: string;
  important_information: string;
  facilities: string[];
  images: { url: string; caption: string }[];
  checkin_time: string | null;
  checkout_time: string | null;
};

export type HotelBooking = {
  id: string;
  status: 'quoted' | 'confirmed' | 'failed' | 'cancelled';
  hotel_id: string;
  hotel_name: string;
  /** makkah / madinah, or the city's name elsewhere. */
  city: string | null;
  hotel_address: string | null;
  hotel_photo: string | null;
  checkin: string;
  checkout: string;
  rooms: { occupancy_number: number; name: string; board: string; adults: number; children: number }[];
  guests: { occupancyNumber: number; firstName: string; lastName: string }[] | null;
  currency_code: string;
  sell_amount: number;
  refundable: boolean;
  cancellation_policies: CancellationInfo[] | null;
  quote_expires_at: string | null;
  supplier_booking_id: string | null;
  hotel_confirmation_code: string | null;
  sandbox: boolean;
  refund_amount: number | null;
  cancellation_fee: number | null;
  cancelled_at: string | null;
  created_at: string;
};

type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

async function hotelsFetch<T>(path: string, init: RequestInit = {}): Promise<Result<T>> {
  const auth = await getAuthHeaders();
  if (!('authorization' in auth)) {
    return { ok: false, status: 401, error: 'auth' };
  }
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      ...init,
      // Live prices and availability: never cache.
      cache: 'no-store',
      headers: {
        'content-type': 'application/json',
        'x-publishable-api-key': PUBLISHABLE_KEY,
        ...auth,
        ...(init.headers ?? {})
      }
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, error: json?.message ?? `Request failed (${res.status})` };
    }
    return { ok: true, data: json as T };
  } catch (e) {
    return { ok: false, status: 503, error: (e as Error).message };
  }
}

export async function searchHotels(params: {
  /** makkah, madinah, or an airport / city code. */
  city: string;
  checkin: string;
  checkout: string;
  rooms: string;
  lang: 'ar' | 'en';
}) {
  const q = new URLSearchParams(params);
  return hotelsFetch<{ hotels: HotelSearchResult[]; count: number; sandbox: boolean }>(`/store/hotels?${q}`);
}

export async function getHotel(
  id: string,
  params: { checkin: string; checkout: string; rooms: string; lang: 'ar' | 'en' }
) {
  const q = new URLSearchParams(params);
  return hotelsFetch<{ hotel: HotelDetails; offers: HotelOffer[] }>(
    `/store/hotels/${encodeURIComponent(id)}?${q}`
  );
}

/** Locks the price with the supplier. Returns the quote id to book. */
export async function createHotelQuote(input: { offer_id: string; hotel_id: string; lang: 'ar' | 'en' }) {
  return hotelsFetch<{ quote: HotelBooking; price_changed: boolean; cancellation_changed: boolean }>(
    '/store/hotels/quotes',
    { method: 'POST', body: JSON.stringify(input) }
  );
}

export async function getHotelBooking(id: string) {
  return hotelsFetch<{ booking: HotelBooking }>(`/store/hotels/bookings/${encodeURIComponent(id)}`);
}

export async function listHotelBookings() {
  return hotelsFetch<{ bookings: HotelBooking[] }>('/store/hotels/bookings');
}

export async function bookHotel(input: {
  quote_id: string;
  guests: { occupancyNumber: number; firstName: string; lastName: string }[];
}) {
  const res = await hotelsFetch<{ booking: HotelBooking; balance: number }>('/store/hotels/bookings', {
    method: 'POST',
    body: JSON.stringify(input)
  });
  if (res.ok) {
    revalidatePath('/[locale]/user/hotel-bookings', 'page');
    revalidatePath('/[locale]/user/wallet', 'page');
  }
  return res;
}

export async function cancelHotelBooking(id: string) {
  const res = await hotelsFetch<{ booking: HotelBooking }>(
    `/store/hotels/bookings/${encodeURIComponent(id)}/cancel`,
    { method: 'POST' }
  );
  if (res.ok) {
    revalidatePath('/[locale]/user/hotel-bookings', 'page');
  }
  return res;
}
