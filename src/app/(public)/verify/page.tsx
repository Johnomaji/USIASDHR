import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AlertCircle, BadgeCheck } from 'lucide-react'
import { prisma } from '@/lib/prisma'

export const metadata: Metadata = {
  title: 'Verify a certificate',
  description: 'Check that a USIASDHR Academy certificate is genuine using its certificate number.',
}

type Props = { searchParams: Promise<{ code?: string | string[] }> }

/** Accepts a bare code or the whole "usiasdhr.com/verify/…" address copied from a certificate. */
function normaliseCode(input: string) {
  const trimmed = input.trim().replace(/\/+$/, '')
  const afterVerify = trimmed.split('/verify/').pop() ?? trimmed
  return afterVerify.split(/[/?#]/)[0].trim()
}

export default async function VerifyLookupPage({ searchParams }: Props) {
  const raw = (await searchParams).code
  const input = typeof raw === 'string' ? raw : ''
  const code = normaliseCode(input)

  if (code) {
    const cert = await prisma.certificate.findUnique({
      where: { certificateCode: code },
      select: { certificateCode: true },
    })
    if (cert) redirect(`/verify/${cert.certificateCode}`)
  }

  const notFound = input.trim() !== ''

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
      <div className="text-center mb-8">
        <BadgeCheck className="w-10 h-10 mx-auto text-primary-600" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Verify a certificate</h1>
        <p className="mt-2 text-slate-600">
          Enter the certificate number printed at the bottom of a USIASDHR Academy certificate to
          confirm it is genuine.
        </p>
      </div>

      <form method="get" className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        {notFound && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              No certificate matches that number. Check it against the certificate and try again.
            </span>
          </div>
        )}
        <div className="space-y-1.5">
          <label htmlFor="code" className="block text-sm font-medium text-slate-700">
            Certificate number
          </label>
          <input
            id="code"
            name="code"
            type="text"
            required
            defaultValue={input}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={notFound ? true : undefined}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 font-mono text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="e.g. cmxk9p2v40001a8u6hq3z7t5d"
          />
        </div>
        <button
          type="submit"
          className="w-full px-5 py-2.5 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 transition-colors"
        >
          Verify
        </button>
      </form>
    </div>
  )
}
