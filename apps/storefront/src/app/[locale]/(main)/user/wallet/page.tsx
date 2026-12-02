import { Suspense } from "react"
import { redirect } from "next/navigation"

import { RouteFallback } from "@/components/molecules/RouteFallback/RouteFallback"
import { UserNavigation } from "@/components/molecules/UserNavigation/UserNavigation"
import { WalletView } from "@/components/sections/Wallet/WalletView"
import { retrieveCustomer } from "@/lib/data/customer"
import { getWallet, listTopups, listWalletTransactions } from "@/lib/data/wallet"

export default function WalletPage() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <WalletPageContent />
    </Suspense>
  )
}

async function WalletPageContent() {
  const customer = await retrieveCustomer()
  if (!customer) {
    redirect("/login")
  }

  const [wallet, topups, statement] = await Promise.all([
    getWallet(),
    listTopups(),
    listWalletTransactions(50, 0),
  ])

  return (
    <main className="container">
      <div className="user-grid grid grid-cols-1 md:grid-cols-4 mt-6 gap-5 md:gap-8">
        <UserNavigation />
        <div className="md:col-span-3">
          <WalletView
            summary={
              wallet?.wallet ?? {
                balance: 0,
                currency_code: "sar",
                pending_topups: 0,
                pending_amount: 0,
              }
            }
            bankAccounts={wallet?.bank_accounts ?? []}
            topups={topups?.topups ?? []}
            transactions={statement?.transactions ?? []}
          />
        </div>
      </div>
    </main>
  )
}
