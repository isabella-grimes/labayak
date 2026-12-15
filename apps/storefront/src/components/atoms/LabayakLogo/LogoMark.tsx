"use client"

import { useEffect, useRef } from "react"

/** Degrees of turn per pixel scrolled: one full flip every ~1,400px. */
const DEG_PER_PX = 0.25

/**
 * The gold Labayak mark. It turns slowly around its vertical axis as the
 * page scrolls (left to right going down, back again going up). Only the
 * transform changes, once per frame, and it stays still when the visitor
 * prefers reduced motion.
 */
export function LogoMark() {
  const ref = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let frame = 0
    const paint = () => {
      frame = 0
      el.style.transform = motion.matches ? "" : `perspective(400px) rotateY(${(window.scrollY * DEG_PER_PX) % 360}deg)`
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint)
    }
    paint()
    window.addEventListener("scroll", onScroll, { passive: true })
    motion.addEventListener("change", paint)
    return () => {
      window.removeEventListener("scroll", onScroll)
      motion.removeEventListener("change", paint)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src="/labayak-mark.png"
      alt=""
      width={34}
      height={40}
      className="h-10 w-auto will-change-transform"
      decoding="async"
      data-testid="logo-mark"
    />
  )
}
