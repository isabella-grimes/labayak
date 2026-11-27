import { NextRequest, NextResponse } from 'next/server';
import { getAuthHeaders } from '@/lib/data/cookies';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Upload one chat photo or file (multipart "file"). A route handler rather
 * than a server action: uploads can be large and slow, and server actions run
 * one at a time. The backend checks the type, size and contents again.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== request.headers.get('host')) {
    return NextResponse.json({ message: 'Not allowed' }, { status: 403 });
  }
  if (!/^conv_[A-Za-z0-9]+$/.test(id)) return NextResponse.json({ message: 'Not found' }, { status: 404 });
  const auth = await getAuthHeaders().catch(() => ({}));
  if (!('authorization' in auth)) return NextResponse.json({ message: 'auth' }, { status: 401 });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) {
    return NextResponse.json({ message: 'too_big' }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ message: 'No file' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ message: 'too_big' }, { status: 413 });
  const content = Buffer.from(await file.arrayBuffer()).toString('base64');
  try {
    const res = await fetch(`${BACKEND_URL}/store/messages/${id}/attachments`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'content-type': 'application/json', 'x-publishable-api-key': PUBLISHABLE_KEY, ...auth },
      body: JSON.stringify({ filename: file.name.slice(0, 200) || 'file', content }),
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status, headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'network' }, { status: 502 });
  }
}
