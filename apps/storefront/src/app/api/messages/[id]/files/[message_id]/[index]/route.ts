import { NextRequest, NextResponse } from 'next/server';
import { getAuthHeaders } from '@/lib/data/cookies';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

/** Open a chat photo or file. The backend only serves it to the people in the conversation. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; message_id: string; index: string }> }
) {
  const { id, message_id, index } = await params;
  if (!/^conv_[A-Za-z0-9]+$/.test(id) || !/^msg_[A-Za-z0-9]+$/.test(message_id) || !/^[0-4]$/.test(index)) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }
  const auth = await getAuthHeaders().catch(() => ({}));
  if (!('authorization' in auth)) return NextResponse.json({ message: 'auth' }, { status: 401 });
  try {
    const res = await fetch(`${BACKEND_URL}/store/messages/${id}/attachments/${message_id}/${index}`, {
      cache: 'no-store',
      headers: { 'x-publishable-api-key': PUBLISHABLE_KEY, ...auth },
    });
    if (!res.ok || !res.body) return NextResponse.json({ message: 'Not found' }, { status: res.status === 401 ? 401 : 404 });
    const headers = new Headers({ 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' });
    for (const h of ['content-type', 'content-length', 'content-disposition', 'content-security-policy']) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new NextResponse(res.body, { status: 200, headers });
  } catch {
    return NextResponse.json({ message: 'network' }, { status: 502 });
  }
}
