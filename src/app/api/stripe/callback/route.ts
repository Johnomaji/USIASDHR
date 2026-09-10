import { NextRequest, NextResponse } from 'next/server'
import { getStripe } from '@/lib/stripe'
import { fulfillPayment } from '@/lib/fulfillment'

// Stripe's success_url. The webhook is the authoritative path; this exists so a
// returning learner gets access immediately instead of waiting on delivery.
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get('session_id')
  if (!sessionId) return NextResponse.redirect(new URL('/courses', request.url))

  let reference: string | null = null
  let paid = false
  try {
    const checkout = await getStripe().checkout.sessions.retrieve(sessionId)
    reference = checkout.metadata?.reference ?? checkout.client_reference_id
    paid = checkout.payment_status === 'paid'
  } catch {
    return NextResponse.redirect(new URL('/courses', request.url))
  }

  if (!reference) return NextResponse.redirect(new URL('/courses', request.url))

  if (!paid) {
    return NextResponse.redirect(new URL('/courses?payment=pending', request.url))
  }

  const slug = await fulfillPayment(reference, sessionId)
  if (!slug) return NextResponse.redirect(new URL('/courses', request.url))

  return NextResponse.redirect(new URL(`/learn/${slug}`, request.url))
}
