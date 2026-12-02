'use server';

import { getAuthHeaders } from './cookies';

/**
 * Agency <-> provider messages (Mercur "messaging" block, /store/messages).
 * Messages with email addresses, phone numbers or links are refused by the
 * platform's filters, so conversations stay on Labayak.
 */

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type Conversation = {
  id: string;
  seller_id: string;
  last_message_preview: string | null;
  last_message_sender_type: 'customer' | 'seller' | null;
  last_message_at: string | null;
  unread_count_customer: number;
};

export type Attachment = {
  name: string;
  mime: string;
  size: number;
  kind: 'image' | 'file';
};

export type Message = {
  id: string;
  sender_type: 'customer' | 'seller';
  body: string;
  attachments?: Attachment[] | null;
  created_at: string;
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<Result<T>> {
  const auth = (await getAuthHeaders().catch(() => ({}))) as Record<string, string>;
  if (!('authorization' in auth)) return { ok: false, error: 'auth' };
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

const id = (v: string) => (/^conv_[A-Za-z0-9]+$/.test(v) ? v : '');

export async function listConversations() {
  return call<{ conversations: Conversation[] }>('/store/messages?limit=50');
}

export async function getThread(conversationId: string) {
  const r = await call<{ messages: Message[] }>(`/store/messages/${id(conversationId)}?limit=100`);
  if (r.ok) {
    // Opening a conversation marks it read.
    await call(`/store/messages/${id(conversationId)}/read`, { method: 'POST', body: {} });
    r.data.messages = [...r.data.messages].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  return r;
}

/** `attachments` are the keys returned by /api/messages/:id/attachments. */
export async function sendMessage(conversationId: string, body: string, attachments: string[] = []) {
  return call<{ message: Message }>(`/store/messages/${id(conversationId)}`, {
    method: 'POST',
    body: { body: body.trim().slice(0, 2000), attachments: attachments.filter((k) => typeof k === 'string').slice(0, 5) }
  });
}

export async function startConversation(sellerId: string, body: string) {
  if (!/^sel_[A-Za-z0-9]+$/.test(sellerId)) return { ok: false, error: 'Choose a provider' } as const;
  const text = body.trim().slice(0, 2000);
  return call<{ conversation: Conversation }>('/store/messages', { method: 'POST', body: { seller_id: sellerId, ...(text ? { body: text } : {}) } });
}

