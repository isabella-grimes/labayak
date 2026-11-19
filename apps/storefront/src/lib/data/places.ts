'use server';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type Place = {
  /** Sent with the search: an IATA airport or city code, or makkah / madinah. */
  code: string;
  kind: 'airport' | 'metro' | 'city';
  name: string;
  city: string;
  country: string;
  country_name: string;
  airports?: string[];
};

/** Airports and cities matching a code ("JED"), a city ("Dhaka", "جدة") or a country. */
export async function searchPlaces(q: string, purpose: 'flights' | 'hotels', lang: 'en' | 'ar'): Promise<Place[]> {
  const params = new URLSearchParams({ q: q.slice(0, 60), for: purpose, lang });
  try {
    const res = await fetch(`${BACKEND_URL}/store/places?${params}`, {
      headers: { 'x-publishable-api-key': PUBLISHABLE_KEY },
      next: { revalidate: 3600 }
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { places?: Place[] };
    return json.places ?? [];
  } catch {
    return [];
  }
}
