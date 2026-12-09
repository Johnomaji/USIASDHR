'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import {
  previewCoupon,
  initiateFlutterwavePayment,
  type CouponPreview,
} from '@/actions/payment'

type Props = {
  courseId: string
  priceNgn: number
  priceUsd: number
  compareAtNgn: number | null
}

const ngn = (amount: number) => `₦${amount.toLocaleString('en-NG')}`

type PayButtonProps = {
  action: (formData: FormData) => void
  className: string
  children: React.ReactNode
}

/**
 * Both buttons lock while either is submitting: creating a checkout session
 * takes a second or so against the provider, and a second click in that window
 * opens a duplicate session.
 *
 * Which button was clicked is tracked locally rather than read from
 * useFormStatus().data — React overrides any `name` prop on a button whose
 * formAction is a function, so the button cannot identify itself in the
 * FormData. No reset is needed because every outcome navigates away.
 */
function PayButton({ action, className, children }: PayButtonProps) {
  const { pending } = useFormStatus()
  const [clicked, setClicked] = useState(false)
  const busy = pending && clicked

  return (
    <button
      type="submit"
      formAction={action}
      onClick={() => setClicked(true)}
      disabled={pending}
      aria-busy={busy}
      className={`${className} disabled:opacity-60 disabled:cursor-not-allowed`}
    >
      {busy ? 'Taking you to checkout…' : children}
    </button>
  )
}

export default function CheckoutPanel({ courseId, priceNgn, priceUsd, compareAtNgn }: Props) {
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
          <>
            {compareAtNgn !== null && (
              <p className="text-sm text-slate-400 line-through">{ngn(compareAtNgn)}</p>
            )}
            <p className="text-2xl font-bold text-slate-900 mb-1">
              {ngn(priceNgn)}
              <span className="text-base font-medium text-slate-500"> or ${priceUsd}</span>
            </p>
          </>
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
              Coupon {applied.code} applied — you save {ngn(priceNgn - applied.finalNgn)}.
            </span>
          ) : null}
        </p>
      </form>

      <form>
        <input type="hidden" name="courseId" value={courseId} />
        <input type="hidden" name="couponCode" value={applied?.code ?? ''} />

        <PayButton
          action={initiateFlutterwavePayment}
          className="w-full px-6 py-3 rounded-lg bg-primary-600 text-white font-semibold hover:bg-primary-700 transition-colors"
        >
          Pay {ngn(payNgn)} — Enroll Now
        </PayButton>
        <p className="mt-1.5 text-xs text-slate-500">
          Card, bank transfer or USSD via Flutterwave.
        </p>
      </form>
    </div>
  )
}
