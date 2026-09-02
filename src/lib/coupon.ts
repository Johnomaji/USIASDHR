import 'server-only'
import { prisma } from '@/lib/prisma'

export type CouponFailure = { ok: false; error: string }
export type CouponSuccess = {
  ok: true
  couponId: string
  code: string
  discountNgn: number
  finalNgn: number
}

export function normalizeCode(raw: string) {
  return raw.trim().toUpperCase()
}

/**
 * The only place coupon rules are evaluated. The checkout preview and the
 * payment actions both call this so a learner can never be shown one price and
 * charged another.
 */
export async function resolveCoupon(
  rawCode: string,
  courseId: string,
  priceNgn: number
): Promise<CouponFailure | CouponSuccess> {
  const code = normalizeCode(rawCode)
  if (!code) return { ok: false, error: 'Enter a coupon code.' }

  const coupon = await prisma.coupon.findUnique({ where: { code } })
  if (!coupon || !coupon.active) return { ok: false, error: 'That coupon code is not valid.' }

  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: 'That coupon has expired.' }
  }

  if (coupon.maxRedemptions !== null && coupon.redemptions >= coupon.maxRedemptions) {
    return { ok: false, error: 'That coupon has been fully redeemed.' }
  }

  if (coupon.courseId && coupon.courseId !== courseId) {
    return { ok: false, error: 'That coupon does not apply to this course.' }
  }

  const value = Number(coupon.discountValue)
  const rawDiscount =
    coupon.discountType === 'PERCENTAGE' ? (priceNgn * value) / 100 : value

  const discountNgn = Math.min(Math.round(rawDiscount), priceNgn)

  return {
    ok: true,
    couponId: coupon.id,
    code: coupon.code,
    discountNgn,
    finalNgn: priceNgn - discountNgn,
  }
}
