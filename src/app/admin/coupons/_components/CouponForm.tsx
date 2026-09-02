'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { createCoupon, type CouponFormState } from '@/actions/coupon'

type Props = {
  courses: { id: string; title: string }[]
}

export default function CouponForm({ courses }: Props) {
  const [state, formAction, pending] = useActionState<CouponFormState, FormData>(
    createCoupon,
    null
  )
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE')
  const formRef = useRef<HTMLFormElement>(null)

  const created = state !== null && 'ok' in state
  useEffect(() => {
    if (created) formRef.current?.reset()
  }, [created])

  return (
    <form
      ref={formRef}
      action={formAction}
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div>
        <label htmlFor="code" className="block text-sm font-semibold text-slate-700 mb-1.5">
          Coupon code
        </label>
        <input
          id="code"
          name="code"
          type="text"
          required
          placeholder="LAUNCH50"
          autoComplete="off"
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <p className="mt-1.5 text-xs text-slate-400">
          Letters, numbers, and hyphens. Learners can type it in any case.
        </p>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-slate-700 mb-2">Discount type</legend>
        <div className="space-y-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="radio"
              name="discountType"
              value="PERCENTAGE"
              checked={discountType === 'PERCENTAGE'}
              onChange={() => setDiscountType('PERCENTAGE')}
              className="accent-primary-600"
            />
            <span className="text-sm text-slate-700">Percentage off</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="radio"
              name="discountType"
              value="FIXED"
              checked={discountType === 'FIXED'}
              onChange={() => setDiscountType('FIXED')}
              className="accent-primary-600"
            />
            <span className="text-sm text-slate-700">Fixed amount off (Naira)</span>
          </label>
        </div>
      </fieldset>

      <div>
        <label
          htmlFor="discountValue"
          className="block text-sm font-semibold text-slate-700 mb-1.5"
        >
          {discountType === 'PERCENTAGE' ? 'Percentage off' : 'Amount off (₦)'}
        </label>
        <div className="flex items-center gap-2">
          {discountType === 'FIXED' && <span className="text-slate-500 text-sm">₦</span>}
          <input
            id="discountValue"
            name="discountValue"
            type="number"
            required
            min={discountType === 'PERCENTAGE' ? 1 : 100}
            max={discountType === 'PERCENTAGE' ? 100 : undefined}
            step={discountType === 'PERCENTAGE' ? 1 : 100}
            placeholder={discountType === 'PERCENTAGE' ? '50' : '10000'}
            className="w-40 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          {discountType === 'PERCENTAGE' && <span className="text-slate-500 text-sm">%</span>}
        </div>
      </div>

      <div>
        <label htmlFor="courseId" className="block text-sm font-semibold text-slate-700 mb-1.5">
          Applies to
        </label>
        <select
          id="courseId"
          name="courseId"
          defaultValue=""
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="expiresAt" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Expires on <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="expiresAt"
            name="expiresAt"
            type="date"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p className="mt-1.5 text-xs text-slate-400">Usable through the end of this day.</p>
        </div>
        <div>
          <label
            htmlFor="maxRedemptions"
            className="block text-sm font-semibold text-slate-700 mb-1.5"
          >
            Max redemptions <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="maxRedemptions"
            name="maxRedemptions"
            type="number"
            min="1"
            step="1"
            placeholder="Unlimited"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <p className="mt-1.5 text-xs text-slate-400">Counted on payment, not on entry.</p>
        </div>
      </div>

      <p aria-live="polite" className="text-sm">
        {state && 'error' in state && <span className="text-red-600">{state.error}</span>}
        {created && <span className="text-emerald-700">Coupon created.</span>}
      </p>

      <button
        type="submit"
        disabled={pending}
        className="px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
      >
        {pending ? 'Creating…' : 'Create coupon'}
      </button>
    </form>
  )
}
