import { Resend } from 'resend'

const FROM = process.env.EMAIL_FROM ?? 'USIASDHR Academy <noreply@usiasdhr.com>'

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  const resend = new Resend(process.env.RESEND_API_KEY)
  await resend.emails.send({
    from: FROM,
    to,
    subject: 'Reset your USIASDHR Academy password',
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1e293b">
        <p style="font-size:13px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:#7c3aed;margin:0 0 24px">USIASDHR Academy</p>
        <h1 style="font-size:22px;font-weight:700;margin:0 0 12px">Reset your password</h1>
        <p style="color:#475569;margin:0 0 24px;line-height:1.6">
          We received a request to reset the password for your account. Click the button below to choose a new password.
        </p>
        <a href="${resetUrl}"
           style="display:inline-block;padding:12px 24px;background:#7c3aed;color:#fff;font-weight:600;font-size:14px;border-radius:8px;text-decoration:none">
          Reset password
        </a>
        <p style="color:#94a3b8;font-size:13px;margin:24px 0 0;line-height:1.6">
          This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.
        </p>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0" />
        <p style="color:#cbd5e1;font-size:12px;margin:0">
          United States Institute of Autism Spectrum Disorder and Human Rights
        </p>
      </div>
    `,
  })
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export type GoldCertificateRequest = {
  learnerName: string
  learnerEmail: string
  courseTitle: string
  certificateCode: string
  certificateUrl: string
  recipientName: string
  phone: string
  addressLine1: string
  addressLine2: string
  city: string
  region: string
  postalCode: string
  country: string
  notes: string
}

/** Sends a learner's request for a printed, gold-stamped certificate to the foundation. */
export async function sendGoldCertificateRequest(to: string, req: GoldCertificateRequest) {
  const resend = new Resend(process.env.RESEND_API_KEY)
  const rows: [string, string][] = [
    ['Learner', req.learnerName],
    ['Account email', req.learnerEmail],
    ['Course', req.courseTitle],
    ['Certificate code', req.certificateCode],
    ['Mail to', req.recipientName],
    ['Phone', req.phone],
    ['Address line 1', req.addressLine1],
    ['Address line 2', req.addressLine2],
    ['City / town', req.city],
    ['State / region', req.region],
    ['Postal code', req.postalCode],
    ['Country', req.country],
    ['Notes', req.notes],
  ]
  const table = rows
    .filter(([, value]) => value)
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:6px 12px 6px 0;color:#64748b;vertical-align:top;white-space:nowrap">${label}</td>
          <td style="padding:6px 0;color:#1e293b;white-space:pre-line">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join('')

  const { error } = await resend.emails.send({
    from: FROM,
    to,
    replyTo: req.learnerEmail,
    subject: `Gold certificate request: ${req.learnerName} (${req.courseTitle})`,
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#1e293b">
        <p style="font-size:13px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:#252158;margin:0 0 24px">USIASDHR Academy</p>
        <h1 style="font-size:22px;font-weight:700;margin:0 0 12px">Gold-stamped certificate request</h1>
        <p style="color:#475569;margin:0 0 20px;line-height:1.6">
          A learner has asked for a printed, gold-stamped copy of their certificate to be mailed to them.
          They have been told the team will contact them about any printing and shipping cost before it is posted.
          Reply to this email to reach the learner directly.
        </p>
        <table style="border-collapse:collapse;font-size:14px;margin:0 0 24px">${table}</table>
        <a href="${escapeHtml(req.certificateUrl)}"
           style="display:inline-block;padding:12px 24px;background:#252158;color:#fff;font-weight:600;font-size:14px;border-radius:8px;text-decoration:none">
          View the certificate
        </a>
        <p style="margin:16px 0 0;font-size:14px">
          <a href="${escapeHtml(req.certificateUrl)}/pdf?edition=gold" style="color:#8a6a1f;font-weight:600">
            Download the print file (gold edition, A4 landscape PDF)
          </a>
        </p>
      </div>
    `,
  })
  if (error) throw new Error(`Gold certificate request email failed: ${error.message}`)
}

/** Tells the learner their gold certificate request was received and what happens next. */
export async function sendGoldCertificateConfirmation(
  to: string,
  details: { learnerName: string; courseTitle: string; contactEmail: string },
) {
  const resend = new Resend(process.env.RESEND_API_KEY)
  const { error } = await resend.emails.send({
    from: FROM,
    to,
    replyTo: details.contactEmail,
    subject: 'We received your gold certificate request',
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1e293b">
        <p style="font-size:13px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:#252158;margin:0 0 24px">USIASDHR Academy</p>
        <h1 style="font-size:22px;font-weight:700;margin:0 0 12px">Your request is in</h1>
        <p style="color:#475569;margin:0 0 16px;line-height:1.6">
          Hello ${escapeHtml(details.learnerName)}, thank you for requesting a gold-stamped copy of your
          certificate for <strong>${escapeHtml(details.courseTitle)}</strong>.
        </p>
        <p style="color:#475569;margin:0 0 16px;line-height:1.6">
          Our team will print your certificate with a gold seal and mail it to the address you gave us.
          Before it is posted, we will email you to confirm your details and any printing and shipping cost.
        </p>
        <p style="color:#475569;margin:0 0 24px;line-height:1.6">
          Questions? Reply to this email or write to
          <a href="mailto:${escapeHtml(details.contactEmail)}" style="color:#252158">${escapeHtml(details.contactEmail)}</a>.
        </p>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0" />
        <p style="color:#cbd5e1;font-size:12px;margin:0">
          United States Institute of Autism Spectrum Disorder and Human Rights
        </p>
      </div>
    `,
  })
  if (error) throw new Error(`Gold certificate confirmation email failed: ${error.message}`)
}
