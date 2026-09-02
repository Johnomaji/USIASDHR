import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * Idempotent: the Stripe webhook and the browser return URL routinely race,
 * and either one alone must be enough to grant access.
 */
export async function fulfillPayment(reference: string) {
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

  if (payment.status !== 'COMPLETED') {
    try {
      await prisma.$transaction([
        prisma.payment.update({ where: { reference }, data: { status: 'COMPLETED' } }),
        prisma.enrollment.upsert({
          where: { userId_courseId: { userId: payment.userId, courseId: payment.courseId } },
          update: {},
          create: { userId: payment.userId, courseId: payment.courseId },
        }),
        // Counted on payment, not on preview, so abandoned checkouts don't burn
        // a redemption slot.
        ...(payment.couponId
          ? [
              prisma.coupon.update({
                where: { id: payment.couponId },
                data: { redemptions: { increment: 1 } },
              }),
            ]
          : []),
      ])
    } catch (error) {
      // The other racer enrolled them first; the outcome we wanted still holds.
      const lostRace =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
      if (!lostRace) throw error
    }
  }

  return payment.course.slug
}

export async function markPaymentFailed(reference: string) {
  await prisma.payment.updateMany({
    where: { reference, status: 'PENDING' },
    data: { status: 'FAILED' },
  })
}
