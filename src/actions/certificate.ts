'use server'

import { z } from 'zod'
import { verifySession } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { consume } from '@/lib/rate-limit'
import { GOLD_CERTIFICATE_INBOX, verifyUrl } from '@/lib/certificate-details'
import { sendGoldCertificateConfirmation, sendGoldCertificateRequest } from '@/lib/email'

const required = (label: string, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, { error: `${label} is required.` })
    .max(max, { error: `${label} must be ${max} characters or fewer.` })

const optional = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be ${max} characters or fewer.` })
    .default('')

const goldRequestSchema = z.object({
  recipientName: required('Name', 120),
  phone: required('Phone number', 40).regex(/^[+\d][\d\s()-]{5,}$/, {
    error: 'Enter a phone number using digits, spaces, brackets or dashes.',
  }),
  addressLine1: required('Address', 200),
  addressLine2: optional('Address line 2', 200),
  city: required('City or town', 100),
  region: optional('State or region', 100),
  postalCode: optional('Postal code', 20),
  country: required('Country', 80),
  notes: optional('Notes', 500),
})

type GoldRequestField = keyof z.infer<typeof goldRequestSchema>

export type GoldRequestState =
  | { success: true }
  | {
      errors?: Partial<Record<GoldRequestField, string[]>>
      error?: string
      // React resets the form after the action, so hand back what was typed.
      values?: Partial<Record<GoldRequestField, string>>
    }
  | undefined

export async function requestGoldCertificate(
  _prevState: GoldRequestState,
  formData: FormData,
): Promise<GoldRequestState> {
  const session = await verifySession()

  const code = formData.get('certificateCode')
  if (typeof code !== 'string' || !code) return { error: 'Certificate not found.' }

  const values = Object.fromEntries(
    Object.keys(goldRequestSchema.shape).map((key) => {
      const value = formData.get(key)
      return [key, typeof value === 'string' ? value : undefined]
    }),
  ) as Partial<Record<GoldRequestField, string>>

  const result = goldRequestSchema.safeParse(values)
  if (!result.success) {
    return { errors: result.error.flatten().fieldErrors, values }
  }

  // Only the learner who earned the certificate can ask for it to be posted.
  const cert = await prisma.certificate.findFirst({
    where: { certificateCode: code, userId: session.user.id },
    select: {
      certificateCode: true,
      user: { select: { name: true, email: true } },
      course: { select: { title: true } },
    },
  })
  if (!cert) return { error: 'Certificate not found.', values }

  // Each request emails the foundation, so stop one account from flooding it.
  if (!consume(`gold-certificate:${session.user.id}`, 3, 24 * 60 * 60 * 1000)) {
    return {
      error: `You've sent several requests today. If you need to change your details, email ${GOLD_CERTIFICATE_INBOX}.`,
      values,
    }
  }

  try {
    await sendGoldCertificateRequest(GOLD_CERTIFICATE_INBOX, {
      ...result.data,
      learnerName: cert.user.name,
      learnerEmail: cert.user.email,
      courseTitle: cert.course.title,
      certificateCode: cert.certificateCode,
      certificateUrl: `https://${verifyUrl(cert.certificateCode)}`,
    })
  } catch (err) {
    console.error(err)
    return {
      error: `We couldn't send your request just now. Please try again, or email ${GOLD_CERTIFICATE_INBOX}.`,
      values,
    }
  }

  // The request has reached the foundation; a lost receipt should not tell the
  // learner it failed and prompt a duplicate.
  try {
    await sendGoldCertificateConfirmation(cert.user.email, {
      learnerName: cert.user.name,
      courseTitle: cert.course.title,
      contactEmail: GOLD_CERTIFICATE_INBOX,
    })
  } catch (err) {
    console.error(err)
  }

  return { success: true }
}
