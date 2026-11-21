import { HttpTypes } from "@medusajs/types"
import { cacheLife, cacheTag } from "next/cache"

import { sdk } from "../client"
import { CACHE_TAGS, cacheFailedRead } from "./cache-tags"

export const getCollectionByHandle = async (
  handle: string
): Promise<HttpTypes.StoreCollection | null> => {
  "use cache"
  cacheLife("hours")
  cacheTag(CACHE_TAGS.collections, CACHE_TAGS.collection(handle))

  return (sdk.store.collections
    .query({
      handle,
      fields: "*products",
      fetchOptions: { cache: "no-store" },
    } as never) as unknown as Promise<HttpTypes.StoreCollectionListResponse>)
    .then(({ collections }) => collections[0] ?? null)
    .catch(() => {
      cacheFailedRead()
      return null
    })
}
