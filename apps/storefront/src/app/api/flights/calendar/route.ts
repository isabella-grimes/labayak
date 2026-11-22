import { NextRequest, NextResponse } from 'next/server';
import { getAuthHeaders } from '@/lib/data/cookies';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

/**
 * Lowest fares three days either side (agents site). A route handler, not a
 * server action: it can take 20 seconds when nothing is cached, and server
 * actions run one at a time, so it would hold up "Add to package".
 */
export async function POST(request: NextRequest) {
  // Same-site JSON only: a cross-site form can't send this content type.
  const origin = request.headers.get('origin');
  if (request.headers.get('content-type') !== 'application/json' || (origin && new URL(origin).host !== request.headers.get('host'))) {
    return NextResponse.json({ message: 'Not allowed' }, { status: 403 });
  }
  const auth = await getAuthHeaders().catch(() => ({}));
  if (!('authorization' in auth)) return NextResponse.json({ message: 'auth' }, { status: 401 });
  const body = await request.text();
  if (body.length > 2000) return NextResponse.json({ message: 'Too large' }, { status: 413 });
  try {
    const res = await fetch(`${BACKEND_URL}/store/flights/calendar`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'content-type': 'application/json', 'x-publishable-api-key': PUBLISHABLE_KEY, ...auth },
      body,
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status, headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'network' }, { status: 502 });
  }
}
