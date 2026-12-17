'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { requestGoldCertificate } from '@/actions/certificate'

const inputClass =
  'w-full px-3 py-2.5 rounded-lg border border-slate-300 text-slate-900 bg-white ' +
  'placeholder:text-slate-400 text-base ' +
  'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 ' +
  'aria-[invalid=true]:border-red-400 aria-[invalid=true]:ring-red-300'

type Field = {
  name: string
  label: string
  autoComplete: string
  required?: boolean
  type?: string
  hint?: string
}

const fields: Field[] = [
  { name: 'recipientName', label: 'Name on the envelope', autoComplete: 'name', required: true },
  {
    name: 'phone',
    label: 'Phone number',
    autoComplete: 'tel',
    required: true,
    type: 'tel',
    hint: 'The courier may need it to deliver. Include your country code.',
  },
  { name: 'addressLine1', label: 'Address', autoComplete: 'address-line1', required: true },
  { name: 'addressLine2', label: 'Address line 2', autoComplete: 'address-line2' },
  { name: 'city', label: 'City or town', autoComplete: 'address-level2', required: true },
  { name: 'region', label: 'State or region', autoComplete: 'address-level1' },
  { name: 'postalCode', label: 'Postal code', autoComplete: 'postal-code' },
  { name: 'country', label: 'Country', autoComplete: 'country-name', required: true },
]

type Props = { certificateCode: string; defaultName: string }

export default function GoldRequestForm({ certificateCode, defaultName }: Props) {
  const [state, action, pending] = useActionState(requestGoldCertificate, undefined)

  if (state && 'success' in state) {
    return (
      <div
        role="status"
        className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800"
      >
        <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">Request sent</p>
          <p className="text-sm mt-1 text-emerald-700 leading-relaxed">
            Thank you. Our team will email you to confirm your details and any cost, then print
            your gold-stamped certificate and mail it to you. We&apos;ve sent a copy of this
            request to your email.
          </p>
          <Link
            href="/dashboard"
            className="mt-3 inline-block text-sm font-medium text-emerald-800 underline"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    )
  }

  const failed = state && !('success' in state) ? state : undefined
  const errors = failed?.errors
  const formError = failed?.error
  const values: Record<string, string | undefined> = failed?.values ?? { recipientName: defaultName }

  return (
    <form action={action} noValidate className="space-y-5">
      <input type="hidden" name="certificateCode" value={certificateCode} />

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <p className="text-sm text-slate-500">
        Fields marked <span aria-hidden="true">*</span>
        <span className="sr-only">with an asterisk</span> are required.
      </p>

      {fields.map((field) => {
        const error = errors?.[field.name as keyof typeof errors]?.[0]
        const describedBy = [field.hint && `${field.name}-hint`, error && `${field.name}-error`]
          .filter(Boolean)
          .join(' ')
        return (
          <div key={field.name} className="space-y-1.5">
            <label htmlFor={field.name} className="block text-sm font-medium text-slate-700">
              {field.label}
              {field.required && <span aria-hidden="true"> *</span>}
            </label>
            {field.hint && (
              <p id={`${field.name}-hint`} className="text-xs text-slate-500">
                {field.hint}
              </p>
            )}
            <input
              id={field.name}
              name={field.name}
              type={field.type ?? 'text'}
              autoComplete={field.autoComplete}
              required={field.required}
              defaultValue={values[field.name]}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy || undefined}
              className={inputClass}
            />
            {error && (
              <p id={`${field.name}-error`} className="text-sm text-red-600">
                {error}
              </p>
            )}
          </div>
        )
      })}

      <div className="space-y-1.5">
        <label htmlFor="notes" className="block text-sm font-medium text-slate-700">
          Anything we should know
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={500}
          defaultValue={values.notes}
          aria-invalid={errors?.notes ? true : undefined}
          aria-describedby={errors?.notes ? 'notes-error' : undefined}
          className={inputClass}
          placeholder="Delivery instructions, a landmark near you, and so on"
        />
        {errors?.notes && (
          <p id="notes-error" className="text-sm text-red-600">
            {errors.notes[0]}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="w-full sm:w-auto py-2.5 px-6 bg-primary-600 hover:bg-primary-700 disabled:bg-primary-400 disabled:cursor-not-allowed text-white font-medium rounded-lg text-base transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
      >
        {pending ? 'Sending request…' : 'Send request'}
      </button>
    </form>
  )
}
