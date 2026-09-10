import 'server-only'
import { prisma } from '@/lib/prisma'
import { getStripe } from '@/lib/stripe'
import { fulfillPayment, markPaymentFailed } from '@/lib/fulfillment'

export type RecheckOutcome = {
  status: 'COMPLETED' | 'FAILED' | 'PENDING' | 'UNKNOWN'
  detail: string
}

type PaymentRow = {
  reference: string
  providerRef: string | null
  amount: unknown
  currency: string
  createdAt: Date
  user: { email: string | null }
}

/**
 * Flutterwave can be queried with our own tx_ref, so no stored provider id is
 * needed. Amount and currency are re-checked for the same reason the callback
 * does it — the row is the source of truth for what was owed.
 */
async function recheckFlutterwave(payment: PaymentRow): Promise<RecheckOutcome> {
  const key = process.env.FLUTTERWAVE_SECRET_KEY
  if (!key) return { status: 'UNKNOWN', detail: 'FLUTTERWAVE_SECRET_KEY is not set.' }

  let data: { id?: number; status?: string; amount?: number; currency?: string } | null = null
  try {
    const res = await fetch(
      `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(payment.reference)}`,
      { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' }
    )
    const json = await res.json()
    if (json?.status === 'success') data = json.data
    else return { status: 'UNKNOWN', detail: json?.message ?? 'Flutterwave returned no transaction.' }
  } catch (error) {
    return { status: 'UNKNOWN', detail: `Could not reach Flutterwave: ${String(error)}` }
  }

  if (!data) return { status: 'UNKNOWN', detail: 'No transaction found for this reference.' }

  if (data.status !== 'successful') {
    await markPaymentFailed(payment.reference)
    return { status: 'FAILED', detail: `Flutterwave reports "${data.status}".` }
  }

  if (Number(data.amount ?? 0) < Number(payment.amount) || data.currency !== payment.currency) {
    await markPaymentFailed(payment.reference)
    return {
      status: 'FAILED',
      detail: `Amount mismatch — charged ${data.currency} ${data.amount}, expected ${payment.currency} ${payment.amount}.`,
    }
  }

  await fulfillPayment(payment.reference, data.id ? String(data.id) : undefined)
  return { status: 'COMPLETED', detail: 'Verified and fulfilled. Learner now has access.' }
}

/**
 * Stripe has no way to list sessions by client_reference_id, so without a stored
 * providerRef we fall back to the customer's email over a window around the
 * attempt and match on the reference we set at creation.
 */
async function recheckStripe(payment: PaymentRow): Promise<RecheckOutcome> {
  const stripe = getStripe()

  try {
    let session = null

    if (payment.providerRef) {
      session = await stripe.checkout.sessions.retrieve(payment.providerRef)
    } else if (payment.user.email) {
      const created = Math.floor(payment.createdAt.getTime() / 1000)
      const list = await stripe.checkout.sessions.list({
        customer_details: { email: payment.user.email },
        created: { gte: created - 3600, lte: created + 86_400 },
        limit: 100,
      })
      session =
        list.data.find(
          (s) =>
            s.client_reference_id === payment.reference ||
            s.metadata?.reference === payment.reference
        ) ?? null
    } else {
      return { status: 'UNKNOWN', detail: 'No provider id and no email to search Stripe with.' }
    }

    if (!session) {
      return { status: 'UNKNOWN', detail: 'No matching Stripe session found for this reference.' }
    }

    if (session.payment_status === 'paid') {
      await fulfillPayment(payment.reference, session.id)
      return { status: 'COMPLETED', detail: 'Verified and fulfilled. Learner now has access.' }
    }

    if (session.status === 'expired') {
      await markPaymentFailed(payment.reference)
      return { status: 'FAILED', detail: 'Stripe session expired without payment.' }
    }

    return {
      status: 'PENDING',
      detail: `Stripe session is "${session.status}", payment "${session.payment_status}".`,
    }
  } catch (error) {
    return { status: 'UNKNOWN', detail: `Could not reach Stripe: ${String(error)}` }
  }
}

export async function recheckPayment(paymentId: string): Promise<RecheckOutcome> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      reference: true,
      providerRef: true,
      amount: true,
      currency: true,
      status: true,
      provider: true,
      createdAt: true,
      user: { select: { email: true } },
    },
  })
  if (!payment) return { status: 'UNKNOWN', detail: 'Payment not found.' }

  if (payment.status === 'COMPLETED') {
    return { status: 'COMPLETED', detail: 'Already completed — nothing to do.' }
  }

  if (payment.provider === 'FLUTTERWAVE') return recheckFlutterwave(payment)
  if (payment.provider === 'STRIPE') return recheckStripe(payment)

  return { status: 'UNKNOWN', detail: `No reconciler for provider ${payment.provider}.` }
}
