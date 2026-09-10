import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { settleFlutterwavePayment } from '@/lib/flutterwave'

/**
 * Where the learner lands after checkout. Exists only so someone who returns
 * promptly gets instant access — the webhook is authoritative and will settle
 * the payment regardless of whether this ever runs.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const transactionId = params.get('transaction_id')

  if (transactionId) {
    const { ok, slug } = await settleFlutterwavePayment(transactionId)
    if (ok && slug) return NextResponse.redirect(new URL(`/learn/${slug}`, request.url))
    if (slug) {
      return NextResponse.redirect(new URL(`/courses/${slug}?payment=failed`, request.url))
    }
    return NextResponse.redirect(new URL('/courses', request.url))
  }

  // Cancelled or abandoned checkouts come back with no transaction id. Nothing
  // is marked failed here — the query string is unauthenticated, so a guessed
  // tx_ref could otherwise be used to fail another learner's pending payment.
  const txRef = params.get('tx_ref')
  const payment = txRef
    ? await prisma.payment.findUnique({
        where: { reference: txRef },
        select: { course: { select: { slug: true } } },
      })
    : null

  return NextResponse.redirect(
    new URL(
      payment ? `/courses/${payment.course.slug}?payment=cancelled` : '/courses',
      request.url
    )
  )
}
