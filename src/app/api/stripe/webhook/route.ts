import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { getStripe } from '@/lib/stripe'
import { fulfillPayment, markPaymentFailed } from '@/lib/fulfillment'

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) return new NextResponse('Webhook secret not configured', { status: 500 })

  const signature = request.headers.get('stripe-signature')
  if (!signature) return new NextResponse('Missing signature', { status: 400 })

  // Signature verification needs the unparsed body, so read it as text.
  const rawBody = await request.text()

  let event: Stripe.Event
  try {
    event = await getStripe().webhooks.constructEventAsync(rawBody, signature, webhookSecret)
  } catch {
    return new NextResponse('Invalid signature', { status: 400 })
  }

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object
      const reference = session.metadata?.reference ?? session.client_reference_id
      if (reference && session.payment_status === 'paid') {
        await fulfillPayment(reference, session.id)
      }
      break
    }
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed': {
      const session = event.data.object
      const reference = session.metadata?.reference ?? session.client_reference_id
      if (reference) await markPaymentFailed(reference)
      break
    }
  }

  return NextResponse.json({ received: true })
}
