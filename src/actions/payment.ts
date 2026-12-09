'use server'

import { verifySession } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { getStripe } from '@/lib/stripe'
import { createPaymentLink } from '@/lib/flutterwave'
import { ngnToUsd, ngnToUsdCents } from '@/lib/pricing'
import { resolveCoupon } from '@/lib/coupon'
import { markPaymentFailed } from '@/lib/fulfillment'
import { redirect } from 'next/navigation'

// Flutterwave rejects charges below ₦100, and Stripe below roughly $0.50.
const MIN_CHARGE_NGN = 100

function generateRef() {
  return `usiasdhr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function appUrl() {
  return process.env.APP_URL ?? 'http://localhost:3000'
}

async function enrollFree(userId: string, courseId: string, slug: string) {
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId, courseId } },
    update: {},
    create: { userId, courseId },
  })
  redirect(`/learn/${slug}`)
}

/**
 * Enrolls through a 100%-off coupon. No payment row is written, so this does
 * what fulfillPayment does for paid checkouts: burns one redemption, but only
 * if the coupon still has one left. Both happen in one transaction, so a
 * coupon at its limit enrolls nobody, and a double submit burns at most one.
 * Returns false when the coupon ran out between preview and submit.
 */
async function redeemFullDiscount(userId: string, courseId: string, couponId: string) {
  try {
    await prisma.$transaction(async (tx) => {
      // Throws P2002 if already enrolled (e.g. a double submit), rolling back.
      await tx.enrollment.create({ data: { userId, courseId } })
      const { count } = await tx.coupon.updateMany({
        where: {
          id: couponId,
          active: true,
          OR: [
            { maxRedemptions: null },
            { redemptions: { lt: tx.coupon.fields.maxRedemptions } },
          ],
        },
        data: { redemptions: { increment: 1 } },
      })
      if (count === 0) throw new CouponExhausted()
    })
    return true
  } catch (error) {
    if (error instanceof CouponExhausted) return false
    // Already enrolled: the first submit did the work, so just let them in.
    if ((error as { code?: string }).code === 'P2002') return true
    throw error
  }
}

class CouponExhausted extends Error {}

/**
 * Resolves the course and re-checks any coupon server-side. Returns only when
 * the caller should proceed to a paid checkout; every other path redirects.
 */
async function resolvePaidCheckout(formData: FormData) {
  const session = await verifySession()
  const courseId = formData.get('courseId') as string
  if (!courseId) redirect('/courses')

  const course = await prisma.course.findUnique({
    where: { id: courseId, published: true },
    select: { id: true, slug: true, title: true, isFree: true, price: true },
  })
  if (!course) redirect('/courses')

  if (course.isFree || !course.price) {
    await enrollFree(session.user.id, courseId, course.slug)
  }

  const existing = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: session.user.id, courseId } },
    select: { id: true },
  })
  if (existing) redirect(`/learn/${course.slug}`)

  const listPrice = Number(course.price)
  let price = listPrice
  let couponId: string | null = null

  const rawCode = (formData.get('couponCode') as string | null)?.trim()
  if (rawCode) {
    const result = await resolveCoupon(rawCode, course.id, listPrice)
    // The learner saw a discounted price at preview time; if the coupon has
    // since lapsed, send them back rather than silently charging full price.
    if (!result.ok) redirect(`/courses/${course.slug}?coupon=invalid`)
    price = result.finalNgn
    couponId = result.couponId
  }

  // A full discount leaves nothing to charge, so skip the provider entirely.
  if (price <= 0 && couponId) {
    const redeemed = await redeemFullDiscount(session.user.id, course.id, couponId)
    redirect(redeemed ? `/learn/${course.slug}` : `/courses/${course.slug}?coupon=invalid`)
  }

  if (price < MIN_CHARGE_NGN) price = MIN_CHARGE_NGN

  return { session, course, price, couponId }
}

export async function initiateFlutterwavePayment(formData: FormData) {
  const { session, course, price, couponId } = await resolvePaidCheckout(formData)
  const reference = generateRef()

  // Written before the redirect so the webhook always has a row to settle
  // against, even if the process dies before the learner reaches checkout.
  await prisma.payment.create({
    data: {
      userId: session.user.id,
      courseId: course.id,
      amount: price,
      currency: 'NGN',
      provider: 'FLUTTERWAVE',
      couponId,
      reference,
      
    },
  })

  const link = await createPaymentLink({
    reference,
    amountNgn: price,
    email: session.user.email ?? '',
    title: course.title,
    redirectUrl: `${appUrl()}/api/flutterwave/callback`,
    meta: { courseId: course.id, userId: session.user.id },
  })

  if (!link) {
    await markPaymentFailed(reference)
    redirect(`/courses/${course.slug}?payment=error`)
  }

  redirect(link)
}

export async function initiateStripePayment(formData: FormData) {
  const { session, course, price, couponId } = await resolvePaidCheckout(formData)
  const reference = generateRef()
  const amountCents = await ngnToUsdCents(price)

  // Write first so the webhook always has a record to fulfill against,
  // even if the process dies between Stripe redirect and DB write.
  await prisma.payment.create({
    data: {
      userId: session.user.id,
      courseId: course.id,
      amount: amountCents / 100,
      currency: 'USD',
      provider: 'STRIPE',
      couponId,
      reference,
    },
  })

  let checkoutUrl: string | null = null
  try {
    const checkout = await getStripe().checkout.sessions.create({
      mode: 'payment',
      customer_email: session.user.email ?? undefined,
      client_reference_id: reference,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: amountCents,
            product_data: { name: course.title },
          },
        },
      ],
      metadata: { reference, courseId: course.id, userId: session.user.id },
      success_url: `${appUrl()}/api/stripe/callback?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl()}/courses/${course.slug}?payment=cancelled`,
    })
    checkoutUrl = checkout.url
  } catch {
    checkoutUrl = null
  }

  if (!checkoutUrl) {
    await markPaymentFailed(reference)
    redirect(`/courses/${course.slug}?payment=error`)
  }

  redirect(checkoutUrl)
}

export type CouponPreview =
  | { error: string; code?: undefined }
  | {
      error?: undefined
      code: string
      discountNgn: number
      finalNgn: number
      finalUsd: number
    }

export async function previewCoupon(
  _prevState: CouponPreview | null,
  formData: FormData
): Promise<CouponPreview | null> {
  await verifySession()

  const courseId = formData.get('courseId') as string
  const rawCode = (formData.get('couponCode') as string | null) ?? ''
  if (!rawCode.trim()) return null

  const course = await prisma.course.findUnique({
    where: { id: courseId, published: true },
    select: { id: true, price: true, isFree: true },
  })
  if (!course || course.isFree || !course.price) return { error: 'That coupon code is not valid.' }

  const result = await resolveCoupon(rawCode, course.id, Number(course.price))
  if (!result.ok) return { error: result.error }

  return {
    code: result.code,
    discountNgn: result.discountNgn,
    finalNgn: result.finalNgn,
    finalUsd: result.finalNgn <= 0 ? 0 : await ngnToUsd(result.finalNgn),
  }
}
