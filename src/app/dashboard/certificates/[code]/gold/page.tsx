import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { verifySession } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { GOLD_CERTIFICATE_INBOX } from '@/lib/certificate-details'
import GoldRequestForm from './_components/GoldRequestForm'

export const metadata: Metadata = {
  title: 'Request a gold-stamped certificate',
}

type Props = { params: Promise<{ code: string }> }

export default async function GoldCertificatePage({ params }: Props) {
  const { code } = await params
  const session = await verifySession()

  const cert = await prisma.certificate.findFirst({
    where: { certificateCode: code, userId: session.user.id },
    select: {
      certificateCode: true,
      user: { select: { name: true } },
      course: { select: { title: true } },
    },
  })
  if (!cert) notFound()

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <Link
        href={`/verify/${cert.certificateCode}`}
        className="text-sm text-slate-500 hover:text-slate-800 transition-colors"
      >
        &larr; Back to certificate
      </Link>

      <h1 className="mt-6 text-2xl font-bold text-slate-900">Request a gold-stamped certificate</h1>
      <p className="mt-2 text-slate-600">
        For <span className="font-medium text-slate-900">{cert.course.title}</span>
      </p>

      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 leading-relaxed">
        <p className="font-semibold">What happens next</p>
        <ol className="mt-2 space-y-1.5 list-decimal pl-5">
          <li>We print your certificate on quality paper with an official gold seal.</li>
          <li>
            Before printing, our team emails you to confirm your details and any printing and
            shipping cost.
          </li>
          <li>We mail the certificate to the address you give below.</li>
        </ol>
        <p className="mt-3 text-amber-800">
          Questions? Email{' '}
          <a href={`mailto:${GOLD_CERTIFICATE_INBOX}`} className="underline font-medium">
            {GOLD_CERTIFICATE_INBOX}
          </a>
          .
        </p>
      </div>

      <div className="mt-8 bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
        <GoldRequestForm certificateCode={cert.certificateCode} defaultName={cert.user.name} />
      </div>
    </div>
  )
}
