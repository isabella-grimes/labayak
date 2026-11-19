'use server';

import { HttpTypes } from '@medusajs/types';

import { sdk } from '../client';
import { PAYMENT_DISPLAY_ORDER, sitePaymentProviders } from '../site';
import { getSiteConfig } from './marketplace';
import { getAuthHeaders, getCacheOptions } from './cookies';

export const listCartPaymentMethods = async (regionId: string) => {
  const next = {
    ...(await getCacheOptions('payment_providers'))
  };
  const allowed = (await getSiteConfig()).payment_providers;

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
      // Each site shows only the methods switched on for it in
      // Admin → Integrations (the backend enforces the same rule). If the
      // settings can't be read, fall back to this site's built-in list.
      const allow = allowed ?? sitePaymentProviders();
      return payment_providers
        .filter((p) => allow.includes(p.id))
        .sort((a, b) => PAYMENT_DISPLAY_ORDER.indexOf(a.id) - PAYMENT_DISPLAY_ORDER.indexOf(b.id));
    })
    .catch(() => {
      return null;
    });
};
