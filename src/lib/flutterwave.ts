import 'server-only'
import { prisma } from '@/lib/prisma'
import { fulfillPayment, markPaymentFailed } from '@/lib/fulfillment'

const API_BASE = 'https://api.flutterwave.com/v3'

function secretKey() {
  const key = process.env.FLUTTERWAVE_SECRET_KEY
  if (!key) throw new Error('FLUTTERWAVE_SECRET_KEY is not set')
  return key
}

type PaymentLinkInput = {
  reference: string
  amountNgn: number
  email: string
  title: string
  redirectUrl: string
  meta: Record<string, string>
}

export async function createPaymentLink(input: PaymentLinkInput): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE}/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tx_ref: input.reference,
        amount: String(input.amountNgn),
        currency: 'NGN',
        redirect_url: input.redirectUrl,
        customer: { email: input.email },
        customizations: { title: input.title },
        meta: input.meta,
      }),
    })
    const json = await res.json()
    if (json?.status === 'success' && typeof json?.data?.link === 'string') {
      return json.data.link
    }
  } catch {
    // Fall through to null so the caller can fail the payment row.
  }
  return null
}

export type SettleResult = { ok: boolean; slug: string | null }

/**
 * Verifies a transaction against Flutterwave and fulfills it if genuine.
 *
 * The transaction id arrives from an untrusted source (redirect query string or
 * webhook body), so the payment row is resolved from the *verified* tx_ref that
 * Flutterwave returns rather than from anything the caller supplied. Amount and
 * currency are re-checked against the row for the same reason — a learner could
 * otherwise pay ₦100 against a ₦45,000 course and still be enrolled.
 */
export async function settleFlutterwavePayment(transactionId: string): Promise<SettleResult> {
  let data: {
    tx_ref?: string
    status?: string
    amount?: number
    currency?: string
  } | null = null

  try {
    const res = await fetch(`${API_BASE}/transactions/${transactionId}/verify`, {
      headers: { Authorization: `Bearer ${secretKey()}` },
    })
    const json = await res.json()
    if (json?.status === 'success') data = json.data
  } catch {
    data = null
  }

  if (!data?.tx_ref) return { ok: false, slug: null }
  const reference = data.tx_ref

  const payment = await prisma.payment.findUnique({
    where: { reference },
    select: {
      amount: true,
      currency: true,
      status: true,
      course: { select: { slug: true } },
    },
  })
  if (!payment) return { ok: false, slug: null }

  const slug = payment.course.slug
  if (payment.status === 'COMPLETED') return { ok: true, slug }

  const paidEnough = Number(data.amount ?? 0) >= Number(payment.amount)
  const currencyMatches = data.currency === payment.currency

  if (data.status !== 'successful' || !paidEnough || !currencyMatches) {
    await markPaymentFailed(reference)
    return { ok: false, slug }
  }

  await fulfillPayment(reference, transactionId)
  return { ok: true, slug }
}
