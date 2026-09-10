import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import type { Metadata } from 'next'
import type { PaymentStatus, PaymentProvider, Prisma } from '@prisma/client'
import RecheckButton from './_components/RecheckButton'

export const metadata: Metadata = { title: 'Payments — Admin' }

type Props = {
  searchParams: Promise<{ status?: string; provider?: string }>
}

const STATUSES: PaymentStatus[] = ['PENDING', 'COMPLETED', 'FAILED']
const PROVIDERS: PaymentProvider[] = ['FLUTTERWAVE', 'STRIPE', 'PAYSTACK']

const statusTone: Record<string, string> = {
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  PENDING: 'bg-amber-100 text-amber-800',
  FAILED: 'bg-red-100 text-red-700',
  REFUNDED: 'bg-slate-100 text-slate-600',
}

function money(amount: Prisma.Decimal, currency: string) {
  const value = Number(amount)
  return currency === 'NGN' ? `₦${value.toLocaleString('en-NG')}` : `$${value.toFixed(2)}`
}

function FilterLink({
  href,
  label,
  active,
}: {
  href: string
  label: string
  active: boolean
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'true' : undefined}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
        active
          ? 'bg-primary-600 text-white border-primary-600'
          : 'border-slate-300 text-slate-700 hover:bg-slate-50'
      }`}
    >
      {label}
    </Link>
  )
}

export default async function AdminPaymentsPage({ searchParams }: Props) {
  const { status, provider } = await searchParams

  const statusFilter = STATUSES.find((s) => s === status)
  const providerFilter = PROVIDERS.find((p) => p === provider)

  const payments = await prisma.payment.findMany({
    where: {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(providerFilter ? { provider: providerFilter } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id: true,
      amount: true,
      currency: true,
      provider: true,
      status: true,
      reference: true,
      providerRef: true,
      createdAt: true,
      coupon: { select: { code: true } },
      course: { select: { title: true } },
      user: { select: { name: true, email: true } },
    },
  })

  const pendingCount = await prisma.payment.count({ where: { status: 'PENDING' } })

  const qs = (next: { status?: string; provider?: string }) => {
    const params = new URLSearchParams()
    const s = next.status ?? statusFilter
    const p = next.provider ?? providerFilter
    if (s) params.set('status', s)
    if (p) params.set('provider', p)
    const query = params.toString()
    return query ? `/admin/payments?${query}` : '/admin/payments'
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Payments</h1>
        <span className="text-sm text-slate-500">
          {payments.length} shown · {pendingCount} pending
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        <FilterLink href={qs({ status: '' })} label="All statuses" active={!statusFilter} />
        {STATUSES.map((s) => (
          <FilterLink
            key={s}
            href={qs({ status: s })}
            label={s.charAt(0) + s.slice(1).toLowerCase()}
            active={statusFilter === s}
          />
        ))}
        <span className="w-px h-5 bg-slate-200 mx-1" aria-hidden="true" />
        <FilterLink href={qs({ provider: '' })} label="All providers" active={!providerFilter} />
        {PROVIDERS.map((p) => (
          <FilterLink
            key={p}
            href={qs({ provider: p })}
            label={p.charAt(0) + p.slice(1).toLowerCase()}
            active={providerFilter === p}
          />
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Learner</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Course</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Amount</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Provider</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Status</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Date</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Reconcile</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                  No payments match these filters.
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-900">{p.user.name}</p>
                    <p className="text-xs text-slate-400">{p.user.email}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-700">{p.course.title}</td>
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {money(p.amount, p.currency)}
                    </p>
                    {p.coupon ? (
                      <p className="text-xs text-emerald-700">{p.coupon.code}</p>
                    ) : null}
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-slate-700 text-xs">
                      {p.provider.charAt(0) + p.provider.slice(1).toLowerCase()}
                    </p>
                    <p className="text-xs text-slate-400 font-mono break-all max-w-40">
                      {p.providerRef ?? p.reference}
                    </p>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusTone[p.status] ?? 'bg-slate-100 text-slate-600'}`}
                    >
                      {p.status.charAt(0) + p.status.slice(1).toLowerCase()}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-500 text-xs tabular-nums whitespace-nowrap">
                    {new Date(p.createdAt).toLocaleString('en-NG', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="px-5 py-3">
                    {p.status === 'COMPLETED' ? (
                      <span className="text-xs text-slate-400">—</span>
                    ) : (
                      <RecheckButton paymentId={p.id} />
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
