import 'server-only'

const FALLBACK_NGN_PER_USD = 1350

export function ngnPerUsd() {
  const rate = Number(process.env.NGN_PER_USD)
  return Number.isFinite(rate) && rate > 0 ? rate : FALLBACK_NGN_PER_USD
}

// Rounded up to a whole dollar so learners see $25 rather than $24.73.
export function ngnToUsd(amountNgn: number) {
  return Math.max(1, Math.ceil(amountNgn / ngnPerUsd()))
}

export function ngnToUsdCents(amountNgn: number) {
  return ngnToUsd(amountNgn) * 100
}
