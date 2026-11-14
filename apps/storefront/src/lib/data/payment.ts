'use server';

import { HttpTypes } from '@medusajs/types';

import { sdk } from '../client';
import { sitePaymentProviders } from '../site';
import { getAuthHeaders, getCacheOptions } from './cookies';

export const listCartPaymentMethods = async (regionId: string) => {
  const next = {
    ...(await getCacheOptions('payment_providers'))
  };

  return (sdk.store.paymentProviders
    .query({
      region_id: regionId,
      fetchOptions: {
        headers: { ...(await getAuthHeaders()) },
        next,
        cache: 'force-cache'
      }
    } as never) as unknown as Promise<HttpTypes.StorePaymentProviderListResponse>)
    .then(({ payment_providers }) => {
      // Each site shows only its own methods, in its preferred order
      // (agents site: wallet only). The backend enforces the same rule.
      const order = sitePaymentProviders();
      return payment_providers
        .filter((p) => order.includes(p.id))
        .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    })
    .catch(() => {
      return null;
    });
};
