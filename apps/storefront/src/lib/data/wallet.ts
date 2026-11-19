'use server';

import { revalidatePath } from 'next/cache';

import { getAuthHeaders } from './cookies';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

export type WalletSummary = {
  balance: number;
  currency_code: string;
  pending_topups: number;
  pending_amount: number;
};

export type WalletTransaction = {
  id: string;
  type: 'credit' | 'debit';
  reason: 'topup' | 'order_payment' | 'refund' | 'adjustment' | 'reversal';
  amount: number;
  balance_after: number;
  reference: string | null;
  note: string | null;
  created_at: string;
};

export type TopupRequest = {
  id: string;
  amount: number;
  bank_name: string;
  transfer_reference: string;
  transfer_date: string | null;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
};

export type BankAccount = {
  bank_name: string;
  account_name: string;
  iban: string;
  account_number: string;
};

async function walletFetch<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  const auth = await getAuthHeaders();
  if (!('authorization' in auth)) {
    return null;
  }
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...init,
    // Balances must always be live.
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

/** Balance + latest movements + bank accounts. Null when signed out. */
export async function getWallet() {
  return walletFetch<{
    wallet: WalletSummary;
    transactions: WalletTransaction[];
    bank_accounts: BankAccount[];
  }>('/store/wallet').catch(() => null);
}

export async function listWalletTransactions(limit = 50, offset = 0) {
  return walletFetch<{ transactions: WalletTransaction[]; count: number }>(
    `/store/wallet/transactions?limit=${limit}&offset=${offset}`
  ).catch(() => null);
}

export async function listTopups() {
  return walletFetch<{ topups: TopupRequest[] }>('/store/wallet/topups').catch(() => null);
}

export type TopupFormState = { ok: boolean; error?: string } | null;

/** Server action for the "report a bank transfer" form. */
export async function submitTopup(_prev: TopupFormState, formData: FormData): Promise<TopupFormState> {
  const amount = Number(formData.get('amount'));
  const bank_name = String(formData.get('bank_name') ?? '').trim();
  const transfer_reference = String(formData.get('transfer_reference') ?? '').trim();
  const transfer_date = String(formData.get('transfer_date') ?? '') || undefined;
  const note = String(formData.get('note') ?? '').trim() || undefined;

  if (!amount || amount <= 0 || !bank_name || !transfer_reference) {
    return { ok: false, error: 'missing' };
  }

  try {
    const res = await walletFetch('/store/wallet/topups', {
      method: 'POST',
      body: JSON.stringify({ amount, bank_name, transfer_reference, transfer_date, note })
    });
    if (!res) {
      return { ok: false, error: 'auth' };
    }
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  revalidatePath('/[locale]/user/wallet', 'page');
  return { ok: true };
}
