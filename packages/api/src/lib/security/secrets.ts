/**
 * In production the signing secrets must be real: with the development
 * fallback ("supersecret") anyone could forge admin and agent sign-ins.
 *
 * Checked when the API server loads its routes (medusa start), not in
 * medusa-config.ts: the admin and Team panel builds also read that config,
 * without the API's .env, and must not fail there.
 */
export function assertStrongSecrets() {
  if (process.env.NODE_ENV !== "production") return
  const weak = ["JWT_SECRET", "COOKIE_SECRET"].filter((k) => {
    const v = process.env[k] ?? ""
    return v.length < 32 || v === "supersecret"
  })
  if (weak.length) {
    throw new Error(`Set strong values (32+ random characters) for ${weak.join(" and ")} before starting in production.`)
  }
}
