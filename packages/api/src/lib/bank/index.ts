/** Labayak's own bank account(s) shown to buyers who pay by transfer. */
export function labayakBankAccounts() {
  const name = process.env.LABAYAK_BANK_NAME
  if (!name) {
    return []
  }
  return [
    {
      bank_name: name,
      account_name: process.env.LABAYAK_BANK_ACCOUNT_NAME ?? "",
      iban: process.env.LABAYAK_BANK_IBAN ?? "",
      account_number: process.env.LABAYAK_BANK_ACCOUNT_NUMBER ?? "",
    },
  ]
}
