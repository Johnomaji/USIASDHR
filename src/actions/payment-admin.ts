'use server'

import { verifyRole } from '@/lib/dal'
import { recheckPayment, type RecheckOutcome } from '@/lib/reconcile'
import { revalidatePath } from 'next/cache'

export type RecheckState = (RecheckOutcome & { paymentId: string }) | null

export async function recheckPaymentAction(
  _prevState: RecheckState,
  formData: FormData
): Promise<RecheckState> {
  await verifyRole(['ADMIN'])

  const paymentId = formData.get('paymentId') as string
  if (!paymentId) return null

  const outcome = await recheckPayment(paymentId)
  revalidatePath('/admin/payments')

  return { ...outcome, paymentId }
}
