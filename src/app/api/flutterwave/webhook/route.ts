import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { settleFlutterwavePayment } from '@/lib/flutterwave'
import { markPaymentFailed } from '@/lib/fulfillment'

function hashMatches(received: string, expected: string) {
  const a = Buffer.from(received)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: NextRequest) {
  const secretHash = process.env.FLUTTERWAVE_SECRET_HASH
  if (!secretHash) return new NextResponse('Webhook hash not configured', { status: 500 })

  const signature = request.headers.get('verif-hash')
  if (!signature || !hashMatches(signature, secretHash)) {
    return new NextResponse('Invalid signature', { status: 401 })
  }

  const event = await request.json()

  if (event?.event === 'charge.completed') {
    const data = event.data
    if (data?.status === 'successful' && data?.id) {
      // Re-verifies against the API rather than trusting the payload amount.
      await settleFlutterwavePayment(String(data.id))
    } else if (data?.tx_ref) {
      await markPaymentFailed(data.tx_ref)
    }
  }

  return NextResponse.json({ received: true })
}
