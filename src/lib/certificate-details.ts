/**
 * Fixed wording shared by the certificate page, its PDF and the gold-copy
 * request, so the three never disagree.
 */

/** Second signature on every certificate, beside the course instructor. */
export const FOUNDER_SIGNATORY = {
  name: 'Maria Okafor',
  title: 'Founder',
}

export type SignatureLine = { name: string; label: string }

/**
 * The two lines either side of the seal. When the founder also taught the
 * course she signs once, and the date of issue takes the other line, so the
 * date need not be printed again above them (`dateOnLine`).
 */
export function signatureLines(instructorName: string, issuedAt: Date) {
  const samePerson =
    instructorName.trim().toLowerCase() === FOUNDER_SIGNATORY.name.trim().toLowerCase()
  const lines: [SignatureLine, SignatureLine] = samePerson
    ? [
        { name: FOUNDER_SIGNATORY.name, label: `${FOUNDER_SIGNATORY.title} & Course Instructor` },
        { name: formatIssuedDate(issuedAt), label: 'Date of Issue' },
      ]
    : [
        { name: instructorName, label: 'Course Instructor' },
        { name: FOUNDER_SIGNATORY.name, label: FOUNDER_SIGNATORY.title },
      ]
  return { lines, dateOnLine: samePerson }
}

/** Where requests for a printed, gold-stamped certificate are sent. */
export const GOLD_CERTIFICATE_INBOX = 'info@riabymariafoundation.com'

/** The public domain printed on certificates. The bare domain redirects to www. */
const CERTIFICATE_HOST = 'usiasdhr.com'

/**
 * The address printed on a certificate for checking it, without the scheme.
 * A certificate outlives the machine it was downloaded from, so a local
 * APP_URL (as in development) never ends up on one.
 */
export function verifyUrl(code: string) {
  let host = CERTIFICATE_HOST
  try {
    const { hostname } = new URL(process.env.APP_URL ?? '')
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost')
    if (!isLocal) host = hostname.replace(/^www\./, '')
  } catch {
    // A missing or malformed APP_URL should not stop a certificate from rendering.
  }
  return `${host}/verify/${code}`
}

export function formatIssuedDate(date: Date): string {
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}
