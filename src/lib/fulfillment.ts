import 'server-only'
import { prisma } from '@/lib/prisma'

/**
 * Idempotent: the Stripe webhook and the browser return URL routinely race,
 * and either one alone must be enough to grant access.
 */
export async function fulfillPayment(reference: string, providerRef?: string) {
  const payment = await prisma.payment.findUnique({
    where: { reference },
    select: {
      userId: true,
      courseId: true,
      couponId: true,
      status: true,
      course: { select: { slug: true } },
    },
  })
  if (!payment) return null

  // Atomically transition PENDING → COMPLETED. Only one concurrent caller wins
  // (webhook vs. browser callback race). count === 0 means the other caller
  // already fulfilled it — enrollment upsert below still runs idempotently.
  const { count } = await prisma.payment.updateMany({
    where: { reference, status: 'PENDING' },
    data: { status: 'COMPLETED', ...(providerRef ? { providerRef } : {}) },
  })

  // The loser of the race still records the provider id if the winner had none.
  if (count === 0 && providerRef) {
    await prisma.payment.updateMany({
      where: { reference, providerRef: null },
      data: { providerRef },
    })
  }

  // Enrollment upsert is safe for both callers — the loser just hits update:{}.
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: payment.userId, courseId: payment.courseId } },
    update: {},
    create: { userId: payment.userId, courseId: payment.courseId },
  })

  // Only the winner increments the coupon so it can't be double-burned.
  if (count > 0 && payment.couponId) {
    await prisma.coupon.update({
      where: { id: payment.couponId },
      data: { redemptions: { increment: 1 } },
    })
  }

  return payment.course.slug
}

export async function markPaymentFailed(reference: string) {
  await prisma.payment.updateMany({
    where: { reference, status: 'PENDING' },
    data: { status: 'FAILED' },
  })
}
