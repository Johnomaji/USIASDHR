'use server'

import { verifyRole } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { normalizeCode } from '@/lib/coupon'
import { revalidatePath } from 'next/cache'
import { Prisma, type DiscountType } from '@prisma/client'

export type CouponFormState = { error: string } | { ok: true } | null

export async function createCoupon(
  _prevState: CouponFormState,
  formData: FormData
): Promise<CouponFormState> {
  await verifyRole(['ADMIN'])

  const code = normalizeCode((formData.get('code') as string) ?? '')
  if (!code) return { error: 'Enter a coupon code.' }
  if (!/^[A-Z0-9-]{3,32}$/.test(code)) {
    return { error: 'Code must be 3–32 characters, using letters, numbers, or hyphens only.' }
  }

  const discountType = formData.get('discountType') as DiscountType
  if (discountType !== 'PERCENTAGE' && discountType !== 'FIXED') {
    return { error: 'Choose a discount type.' }
  }

  const discountValue = Number(formData.get('discountValue'))
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return { error: 'Enter a discount greater than zero.' }
  }
  if (discountType === 'PERCENTAGE' && discountValue > 100) {
    return { error: 'A percentage discount cannot exceed 100.' }
  }

  const courseId = (formData.get('courseId') as string) || null

  const expiresRaw = (formData.get('expiresAt') as string) || ''
  let expiresAt: Date | null = null
  if (expiresRaw) {
    // Run to the end of the chosen day rather than midnight, so a coupon dated
    // today is still usable today.
    expiresAt = new Date(`${expiresRaw}T23:59:59`)
    if (Number.isNaN(expiresAt.getTime())) return { error: 'Enter a valid expiry date.' }
  }

  const maxRaw = (formData.get('maxRedemptions') as string) || ''
  let maxRedemptions: number | null = null
  if (maxRaw) {
    maxRedemptions = Number(maxRaw)
    if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1) {
      return { error: 'Max redemptions must be a whole number of at least 1.' }
    }
  }

  try {
    await prisma.coupon.create({
      data: { code, discountType, discountValue, courseId, expiresAt, maxRedemptions },
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { error: `Coupon code ${code} already exists.` }
    }
    throw error
  }

  revalidatePath('/admin/coupons')
  return { ok: true }
}

export async function setCouponActive(couponId: string, active: boolean) {
  await verifyRole(['ADMIN'])
  await prisma.coupon.update({ where: { id: couponId }, data: { active } })
  revalidatePath('/admin/coupons')
}

export async function deleteCoupon(couponId: string) {
  await verifyRole(['ADMIN'])
  // Payments reference coupons for reporting, so detach before removing.
  await prisma.$transaction([
    prisma.payment.updateMany({ where: { couponId }, data: { couponId: null } }),
    prisma.coupon.delete({ where: { id: couponId } }),
  ])
  revalidatePath('/admin/coupons')
}
