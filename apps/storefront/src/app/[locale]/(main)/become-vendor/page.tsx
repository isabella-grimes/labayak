import { redirect } from "next/navigation"

/** Labayak's services come from its own departments, created by the admin: there is no public provider sign-up. */
export default function BecomeVendorPage() {
  redirect("/")
}
