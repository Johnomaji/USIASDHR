import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import CouponForm from './_components/CouponForm'
import CouponRowActions from './_components/CouponRowActions'

export const metadata: Metadata = { title: 'Coupons — Admin' }

function statusOf(coupon: {
  active: boolean
  expiresAt: Date | null
  maxRedemptions: number | null
  redemptions: number
}) {
  if (!coupon.active) return { label: 'Inactive', tone: 'bg-slate-100 text-slate-600' }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return { label: 'Expired', tone: 'bg-amber-100 text-amber-800' }
  }
  if (coupon.maxRedemptions !== null && coupon.redemptions >= coupon.maxRedemptions) {
    return { label: 'Used up', tone: 'bg-amber-100 text-amber-800' }
  }
  return { label: 'Active', tone: 'bg-emerald-100 text-emerald-800' }
}

export default async function AdminCouponsPage() {
  const [coupons, courses] = await Promise.all([
    prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
      include: { course: { select: { title: true } } },
    }),
    prisma.course.findMany({ orderBy: { title: 'asc' }, select: { id: true, title: true } }),
  ])

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Coupons</h1>
        <span className="text-sm text-slate-500">{coupons.length} total</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden order-2 lg:order-1">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="text-left px-5 py-3 font-semibold text-slate-600">Code</th>
                <th className="text-left px-5 py-3 font-semibold text-slate-600">Discount</th>
                <th className="text-left px-5 py-3 font-semibold text-slate-600">Applies to</th>
                <th className="text-left px-5 py-3 font-semibold text-slate-600">Used</th>
                <th className="text-left px-5 py-3 font-semibold text-slate-600">Expires</th>
                <th className="text-left px-5 py-3 font-semibold text-slate-600">Status</th>
                <th className="text-left px-5 py-3 font-semibold text-slate-600">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    No coupons yet.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => {
                  const status = statusOf(c)
                  return (
                    <tr key={c.id}>
                      <td className="px-5 py-3 font-mono font-medium text-slate-900">{c.code}</td>
                      <td className="px-5 py-3 text-slate-700 whitespace-nowrap">
                        {c.discountType === 'PERCENTAGE'
                          ? `${Number(c.discountValue)}% off`
                          : `₦${Number(c.discountValue).toLocaleString('en-NG')} off`}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {c.course?.title ?? 'All courses'}
                      </td>
                      <td className="px-5 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                        {c.redemptions}
                        {c.maxRedemptions !== null ? ` / ${c.maxRedemptions}` : ''}
                      </td>
                      <td className="px-5 py-3 text-slate-500 text-xs tabular-nums whitespace-nowrap">
                        {c.expiresAt
                          ? c.expiresAt.toLocaleDateString('en-NG', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Never'}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${status.tone}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <CouponRowActions couponId={c.id} code={c.code} active={c.active} />
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="order-1 lg:order-2">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">New coupon</h2>
          <CouponForm courses={courses} />
        </div>
      </div>
    </div>
  )
}
