'use client'

import { useActionState } from 'react'
import {
  previewCoupon,
  initiatePaystackPayment,
  initiateStripePayment,
  type CouponPreview,
} from '@/actions/payment'

type Props = {
  courseId: string
  priceNgn: number
  priceUsd: number
}

const ngn = (amount: number) => `₦${amount.toLocaleString('en-NG')}`

export default function CheckoutPanel({ courseId, priceNgn, priceUsd }: Props) {
  const [preview, applyCoupon, applying] = useActionState<CouponPreview | null, FormData>(
    previewCoupon,
    null
  )

  const applied = preview && preview.code ? preview : null
  const payNgn = applied ? applied.finalNgn : priceNgn
  const payUsd = applied ? applied.finalUsd : priceUsd

  return (
    <div>
      <div className="mb-5">
        {applied ? (
          <>
            <p className="text-2xl font-bold text-slate-900 mb-1">
              {ngn(payNgn)}
              <span className="text-base font-medium text-slate-500"> or ${payUsd}</span>
            </p>
            <p className="text-sm text-slate-500 line-through">{ngn(priceNgn)}</p>
          </>
        ) : (
          <p className="text-2xl font-bold text-slate-900 mb-1">
            {ngn(priceNgn)}
            <span className="text-base font-medium text-slate-500"> or ${priceUsd}</span>
          </p>
        )}
        <p className="text-sm text-slate-500">One-time payment &middot; Lifetime access</p>
      </div>

      <form action={applyCoupon} className="mb-5">
        <input type="hidden" name="courseId" value={courseId} />
        <label htmlFor="couponCode" className="block text-sm font-semibold text-slate-700 mb-1.5">
          Have a coupon code?
        </label>
        <div className="flex gap-2">
          <input
            id="couponCode"
            name="couponCode"
            type="text"
            autoComplete="off"
            placeholder="Enter code"
            defaultValue={applied?.code ?? ''}
            className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button
            type="submit"
            disabled={applying}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            {applying ? 'Checking…' : 'Apply'}
          </button>
        </div>
        <p aria-live="polite" className="mt-1.5 text-xs">
          {preview?.error ? (
            <span className="text-red-600">{preview.error}</span>
          ) : applied ? (
            <span className="text-emerald-700">
              Coupon {applied.code} applied — you save {ngn(applied.discountNgn)}.
            </span>
          ) : null}
        </p>
      </form>

      <div role="group" aria-labelledby="payment-options-heading">
        <h2 id="payment-options-heading" className="text-sm font-semibold text-slate-700 mb-3">
          Choose how to pay
        </h2>
        <form>
          <input type="hidden" name="courseId" value={courseId} />
          <input type="hidden" name="couponCode" value={applied?.code ?? ''} />

          <button
            type="submit"
            formAction={initiatePaystackPayment}
            className="w-full px-6 py-3 rounded-lg bg-primary-600 text-white font-semibold hover:bg-primary-700 transition-colors"
          >
            Pay {ngn(payNgn)} in Naira
          </button>
          <p className="mt-1.5 text-xs text-slate-500">Card, bank transfer, or USSD via Paystack.</p>

          <button
            type="submit"
            formAction={initiateStripePayment}
            className="mt-4 w-full px-6 py-3 rounded-lg border-2 border-primary-600 text-primary-700 font-semibold hover:bg-primary-50 transition-colors"
          >
            Pay ${payUsd} in US Dollars
          </button>
          <p className="mt-1.5 text-xs text-slate-500">International card payment via Stripe.</p>
        </form>
      </div>
    </div>
  )
}
