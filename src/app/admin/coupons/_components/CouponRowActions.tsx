'use client'

import { useTransition } from 'react'
import { setCouponActive, deleteCoupon } from '@/actions/coupon'

type Props = {
  couponId: string
  code: string
  active: boolean
}

export default function CouponRowActions({ couponId, code, active }: Props) {
  const [pending, startTransition] = useTransition()

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => setCouponActive(couponId, !active))}
        className="text-xs font-semibold text-primary-700 hover:text-primary-800 disabled:opacity-50"
      >
        {active ? 'Deactivate' : 'Activate'}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Delete coupon ${code}? This cannot be undone.`)) return
          startTransition(() => deleteCoupon(couponId))
        }}
        className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
      >
        Delete
      </button>
    </div>
  )
}
