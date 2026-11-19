"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"

type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void }

/** Counts page changes inside the app (the first view is sent by the scripts themselves). */
export function PluginPageViews() {
  const path = usePathname()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const w = window as W
    w.gtag?.("event", "page_view", { page_path: path })
    w.fbq?.("track", "PageView")
  }, [path])
  return null
}
