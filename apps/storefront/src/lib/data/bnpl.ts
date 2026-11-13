'use server';

import { headers as nextHeaders } from 'next/headers';
import { revalidateTag } from 'next/cache';

import { sdk } from '../client';
import { getAuthHeaders, getCacheTag } from './cookies';
import { retrieveCart } from './cart';
import { getLang } from '@/i18n/server';

/**
 * Creates a Tabby/Tamara checkout session for the current cart and returns the
 * hosted payment page URL. The backend provider gets the amount from the cart's
 * payment collection; these details only describe the order to the provider.
 */
export async function startBnplCheckout(
  providerId: 'pp_tabby_tabby' | 'pp_tamara_tamara',
  locale: string
): Promise<{ url?: string; error?: string }> {
  const cart: any = await retrieveCart();
  if (!cart) {
    return { error: 'Cart not found' };
  }

  const h = await nextHeaders();
  const origin =
    process.env.NEXT_PUBLIC_BASE_URL ||
    `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`;
  const back = (status: string) =>
    `${origin}/${locale}/checkout/bnpl-return?provider=${providerId}&status=${status}`;

  const address = cart.billing_address ?? cart.shipping_address ?? {};
  const data = {
    reference_id: cart.id,
    lang: await getLang(),
    buyer: {
      name: [address.first_name, address.last_name].filter(Boolean).join(' '),
      email: cart.email,
      phone: address.phone
    },
    shipping_address: {
      first_name: address.first_name,
      last_name: address.last_name,
      city: address.city,
      address: [address.address_1, address.address_2].filter(Boolean).join(', '),
      zip: address.postal_code,
      country_code: address.country_code
    },
    items: (cart.items ?? []).map((i: any) => ({
      title: i.product_title ? `${i.product_title} — ${i.variant_title ?? ''}`.trim() : i.title,
      quantity: i.quantity,
      unit_price: i.unit_price,
      reference_id: i.id,
      sku: i.variant_sku ?? undefined,
      category: 'Travel'
    })),
    success_url: back('success'),
    cancel_url: back('cancel'),
    failure_url: back('failure')
  };

  const authHeaders = { ...(await getAuthHeaders()) };

  try {
    let paymentCollection = cart.payment_collection;
    if (!paymentCollection) {
      const { payment_collection } = (await (sdk as any).store.paymentCollections.mutate({
        cart_id: cart.id,
        fetchOptions: { headers: authHeaders }
      } as never)) as any;
      paymentCollection = payment_collection;
    }

    const resp: any = await (sdk as any).store.paymentCollections.$id.paymentSessions.mutate({
      $id: paymentCollection.id,
      provider_id: providerId,
      data,
      fetchOptions: { headers: authHeaders }
    } as never);

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag, { expire: 0 });

    const session = resp?.payment_collection?.payment_sessions?.find(
      (s: any) => s.provider_id === providerId
    );
    const url = session?.data?.web_url as string | undefined;
    if (!url) {
      return { error: 'unavailable' };
    }
    return { url };
  } catch (e: any) {
    return { error: e?.message ?? 'unavailable' };
  }
}
