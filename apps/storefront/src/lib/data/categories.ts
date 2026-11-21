import { HttpTypes } from '@medusajs/types';

import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';
import { CACHE_TAGS, cacheFailedRead } from './cache-tags';

interface CategoriesProps {
  query?: Record<string, unknown>;
}

export const getCategoryByHandle = async (categoryHandle: string) => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.categories, CACHE_TAGS.category(categoryHandle));

  return (sdk.store.productCategories
    .query({
      fields: 'id,name,handle,parent_category_id,*category_children',
      handle: categoryHandle,
      include_descendants_tree: true,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<HttpTypes.StoreProductCategoryListResponse>)
    .then(({ product_categories }) => product_categories[0] ?? null)
    .catch(() => {
      cacheFailedRead();
      return null;
    });
};

// Medusa's `/store/products?category_id=` filters by the exact category only —
// it does not walk into descendants. To make a parent category page list every
// product beneath it, collect the whole subtree of ids and pass them all.
export const collectCategorySubtreeIds = (
  category: Pick<HttpTypes.StoreProductCategory, 'id' | 'category_children'>
): string[] => {
  const ids = [category.id];
  for (const child of category.category_children ?? []) {
    ids.push(...collectCategorySubtreeIds(child));
  }
  return ids;
};
