import 'server-only'

const FALLBACK_NGN_PER_USD = 1350

// Holds the last rate successfully fetched this process lifetime.
let lastKnownRate = FALLBACK_NGN_PER_USD

async function fetchLiveRate(): Promise<number> {
  try {
    const res = await fetch('https://api.frankfurter.dev/v2/rate/USD/NGN', {
      next: { revalidate: 43200 }, // refresh at most once every 12 hours
    })
    if (!res.ok) throw new Error(`Frankfurter ${res.status}`)
    const data = (await res.json()) as { rate?: number }
    if (typeof data.rate === 'number' && data.rate > 0) {
      lastKnownRate = data.rate
      return data.rate
    }
    throw new Error('Invalid rate')
  } catch {
    return lastKnownRate // last successful fetch, or hardcoded fallback on cold start
  }
}

export async function ngnPerUsd(): Promise<number> {
  // NGN_PER_USD in .env acts as a manual override (useful for testing).
  const manual = Number(process.env.NGN_PER_USD)
  if (Number.isFinite(manual) && manual > 0) return manual
  return fetchLiveRate()
}

export async function ngnToUsdCents(amountNgn: number): Promise<number> {
  const rate = await ngnPerUsd()
  const rawCents = Math.round((amountNgn / rate) * 100)
  return Math.max(60, rawCents) // enforce $0.60 floor; Stripe's hard minimum is $0.50
}

export async function ngnToUsd(amountNgn: number): Promise<number> {
  return (await ngnToUsdCents(amountNgn)) / 100
}
