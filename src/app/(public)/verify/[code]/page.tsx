import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Cormorant_Garamond } from 'next/font/google'
import { Download, Award, BadgeCheck } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/dal'
import { formatIssuedDate, signatureLines, verifyUrl } from '@/lib/certificate-details'
import GoldSeal from './_components/GoldSeal'

const serif = Cormorant_Garamond({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
})

type Props = { params: Promise<{ code: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  const cert = await prisma.certificate.findUnique({
    where: { certificateCode: code },
    select: { course: { select: { title: true } } },
  })
  if (!cert) return { title: 'Certificate not found' }
  return { title: `Certificate — ${cert.course.title}` }
}

function Diamond({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute w-3.5 h-3.5 rotate-45 bg-[#c9a227] border border-primary-600 ${className}`}
    />
  )
}

function Signature({ name, label }: { name: string; label: string }) {
  return (
    <div className="w-56 sm:w-64 text-center">
      <p className="min-h-[1.75rem] text-lg sm:text-xl italic text-primary-600 leading-tight">{name}</p>
      <div className="mt-1 h-px bg-slate-500" />
      <p className="mt-1.5 text-[10px] sm:text-xs uppercase tracking-[0.15em] text-slate-500">{label}</p>
    </div>
  )
}

export default async function CertificatePage({ params }: Props) {
  const { code } = await params

  const [cert, session] = await Promise.all([
    prisma.certificate.findUnique({
      where: { certificateCode: code },
      select: {
        userId: true,
        certificateCode: true,
        issuedAt: true,
        user: { select: { name: true } },
        course: {
          select: {
            title: true,
            category: true,
            instructor: { select: { name: true } },
          },
        },
      },
    }),
    getSession(),
  ])

  if (!cert) notFound()

  const isOwner = session?.user.id === cert.userId
  const {
    lines: [left, right],
    dateOnLine,
  } = signatureLines(cert.course.instructor.name, cert.issuedAt)

  return (
    <div className="min-h-screen bg-slate-100 py-10 px-4">
      {/* Actions */}
      <div className="max-w-5xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={isOwner ? '/dashboard' : '/'}
          className="text-sm text-slate-500 hover:text-slate-800 transition-colors"
        >
          &larr; {isOwner ? 'Back to dashboard' : 'Home'}
        </Link>
        <div className="flex flex-wrap gap-3">
          {isOwner && (
            <Link
              href={`/dashboard/certificates/${cert.certificateCode}/gold`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-sm font-semibold hover:bg-amber-100 transition-colors"
            >
              <Award className="w-4 h-4" aria-hidden="true" />
              Request gold-stamped copy
            </Link>
          )}
          <a
            href={`/verify/${cert.certificateCode}/pdf`}
            download
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download PDF
          </a>
        </div>
      </div>

      {/* Verification result, for an employer or anyone checking the code */}
      <div className="max-w-5xl mx-auto mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
        <BadgeCheck className="w-6 h-6 shrink-0 text-emerald-700" aria-hidden="true" />
        <div>
          <h2 className="font-semibold text-emerald-900">Verified certificate</h2>
          <p className="mt-0.5 text-sm text-emerald-800">
            USIASDHR Academy issued this certificate to <strong>{cert.user.name}</strong> on{' '}
            {formatIssuedDate(cert.issuedAt)} for completing <strong>{cert.course.title}</strong>.
          </p>
        </div>
      </div>

      {/* Certificate — mirrors the PDF in src/lib/certificate-pdf.ts */}
      <section
        aria-label="Certificate of completion"
        className={`${serif.className} max-w-5xl mx-auto bg-[#fcf9f0] shadow-xl border-4 border-primary-600 p-1.5 sm:p-2`}
      >
        <div className="relative h-full border-[1.5px] border-[#c9a227] p-1">
          <Diamond className="-top-[8px] -left-[8px]" />
          <Diamond className="-top-[8px] -right-[8px]" />
          <Diamond className="-bottom-[8px] -left-[8px]" />
          <Diamond className="-bottom-[8px] -right-[8px]" />

          <div className="border border-primary-600/60 px-5 py-8 sm:px-14 sm:py-10 text-center sm:aspect-[842/575] flex flex-col items-center justify-between gap-6">
            <div className="flex flex-col items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/certificate-seal.png" alt="USIASDHR seal" className="h-16 w-16 sm:h-20 sm:w-20" />
              <p className="mt-3 text-xs sm:text-sm font-bold tracking-[0.3em] text-primary-600">
                USIASDHR ACADEMY
              </p>
              <h1 className="mt-3 text-4xl sm:text-6xl font-bold tracking-[0.15em] text-primary-600 leading-none">
                CERTIFICATE
              </h1>
              <p className="mt-2 text-sm sm:text-lg tracking-[0.4em] text-[#8a6a1f]">OF COMPLETION</p>
              <div className="mt-3 flex items-center gap-3 w-56 sm:w-72" aria-hidden="true">
                <div className="flex-1 h-px bg-[#c9a227]" />
                <span className="w-2 h-2 rotate-45 bg-[#c9a227]" />
                <div className="flex-1 h-px bg-[#c9a227]" />
              </div>
            </div>

            <div className="flex flex-col items-center">
              <p className="text-lg sm:text-xl italic text-slate-600">This is to certify that</p>
              <p className="mt-2 px-6 sm:px-10 pb-2 border-b border-[#c9a227] text-4xl sm:text-6xl font-bold italic text-primary-600 leading-tight break-words">
                {cert.user.name}
              </p>
              <p className="mt-4 text-lg sm:text-xl italic text-slate-600">
                has successfully completed the course
              </p>
              <p className="mt-2 text-2xl sm:text-4xl font-bold text-primary-600 leading-snug max-w-3xl">
                {cert.course.title}
              </p>
              {!dateOnLine && (
                <p className="mt-3 text-base sm:text-lg italic text-slate-500">
                  Awarded on {formatIssuedDate(cert.issuedAt)}
                </p>
              )}
            </div>

            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-6">
              <Signature {...left} />
              <GoldSeal className="w-20 h-24 sm:w-24 sm:h-28 shrink-0" />
              <Signature {...right} />
            </div>

            <p className="text-xs sm:text-sm text-slate-500 break-all">
              Certificate No. {cert.certificateCode} &middot; Verify at{' '}
              <span className="text-primary-600">{verifyUrl(cert.certificateCode)}</span>
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto mt-6 text-center">
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
          {cert.course.category}
        </span>
        <p className="mt-3 text-xs text-slate-500">
          This certificate was issued by USIASDHR Academy and can be verified using the code above.
        </p>
      </div>
    </div>
  )
}
