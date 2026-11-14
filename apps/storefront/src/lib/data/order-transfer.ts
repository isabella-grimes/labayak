'use server';

import { revalidatePath } from 'next/cache';

import { getAuthHeaders } from './cookies';
import type { BankAccount } from './wallet';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type OrderTransfer = {
  id: string;
  status: 'awaiting_transfer' | 'submitted' | 'confirmed' | 'rejected' | 'cancelled';
  amount: number;
  currency_code: string;
  bank_name: string | null;
  transfer_reference: string | null;
  transfer_date: string | null;
  note: string | null;
  submitted_at: string | null;
  admin_note: string | null;
};

export type OrderTransferFormState = { ok: boolean; error?: string } | null;

async function call<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  const auth = await getAuthHeaders();
  if (!('authorization' in auth)) {
    return null;
  }
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      'content-type': 'application/json',
      'x-publishable-api-key': PUBLISHABLE_KEY,
      ...auth,
      ...(init.headers ?? {})
    }
  });
  if (res.status === 401) {
    return null;
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message ?? `Request failed (${res.status})`);
  }
  return json as T;
}

/** Bank-transfer status for an order set, or null if it wasn't paid by transfer. */
export async function getOrderTransfer(orderGroupId: string) {
  const res = await call<{ transfer: OrderTransfer | null; bank_accounts: BankAccount[] }>(
    `/store/order-groups/${orderGroupId}/bank-transfer`
  ).catch(() => null);
  return res?.transfer ? res : null;
}

export async function submitOrderTransfer(
  _prev: OrderTransferFormState,
  formData: FormData
): Promise<OrderTransferFormState> {
  const orderGroupId = String(formData.get('order_group_id') ?? '');
  const bank_name = String(formData.get('bank_name') ?? '').trim();
  const transfer_reference = String(formData.get('transfer_reference') ?? '').trim();
  const transfer_date = String(formData.get('transfer_date') ?? '') || undefined;
  const note = String(formData.get('note') ?? '').trim() || undefined;
  if (!orderGroupId || !bank_name || !transfer_reference) {
    return { ok: false, error: 'missing' };
  }
  try {
    const res = await call(`/store/order-groups/${orderGroupId}/bank-transfer`, {
      method: 'POST',
      body: JSON.stringify({ bank_name, transfer_reference, transfer_date, note })
    });
    if (!res) {
      return { ok: false, error: 'auth' };
    }
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  revalidatePath('/[locale]/user/orders/[id]', 'page');
  return { ok: true };
}
