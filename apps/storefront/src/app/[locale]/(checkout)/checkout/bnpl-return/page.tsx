import { Suspense } from "react"
import { BnplReturn } from "./BnplReturn"

/** Tabby/Tamara send the agency back here after their hosted checkout. */
export default function BnplReturnPage() {
  return (
    <Suspense fallback={null}>
      <BnplReturn />
    </Suspense>
  )
}
