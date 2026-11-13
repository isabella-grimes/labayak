import { getWallet } from "@/lib/data/wallet"
import { WalletBalanceChip } from "./WalletBalanceChip"

/** Server part: fetches the live balance; renders nothing for guests. */
export async function WalletBalance() {
  const data = await getWallet()
  if (!data) {
    return null
  }
  return (
    <WalletBalanceChip
      balance={data.wallet.balance}
      pending={data.wallet.pending_topups}
    />
  )
}
