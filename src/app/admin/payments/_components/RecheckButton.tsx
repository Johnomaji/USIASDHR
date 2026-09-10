'use client'

import { useActionState } from 'react'
import { recheckPaymentAction, type RecheckState } from '@/actions/payment-admin'

const toneFor: Record<string, string> = {
  COMPLETED: 'text-emerald-700',
  FAILED: 'text-red-600',
  PENDING: 'text-amber-700',
  UNKNOWN: 'text-slate-500',
}

export default function RecheckButton({ paymentId }: { paymentId: string }) {
  const [state, recheck, pending] = useActionState<RecheckState, FormData>(
    recheckPaymentAction,
    null
  )

  const result = state?.paymentId === paymentId ? state : null

  return (
    <form action={recheck}>
      <input type="hidden" name="paymentId" value={paymentId} />
      <button
        type="submit"
        disabled={pending}
        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
      >
        {pending ? 'Checking…' : 'Re-check'}
      </button>
      {result ? (
        <p aria-live="polite" className={`mt-1 text-xs max-w-56 ${toneFor[result.status]}`}>
          {result.detail}
        </p>
      ) : null}
    </form>
  )
}
