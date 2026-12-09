import 'server-only'

/**
 * Cloudflare Turnstile server-side check.
 *
 * Off when TURNSTILE_SECRET_KEY is unset, so local development works without
 * Cloudflare keys. Set both TURNSTILE_SECRET_KEY and
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY in production, or bots can sign up freely.
 */
/** True when the token came from a solved challenge. Each token works once. */
export async function verifyTurnstile(token: string | null, ip: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true
  if (!token) return false

  const body = new URLSearchParams({ secret, response: token })
  if (ip !== 'unknown') body.set('remoteip', ip)

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(10_000),
    })
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch (error) {
    // Refuse rather than let signups through unchecked while Cloudflare is unreachable.
    console.error('Turnstile verification failed:', error)
    return false
  }
}
