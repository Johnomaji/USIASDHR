import { prisma } from '@/lib/prisma'
import { renderCertificatePdf } from '@/lib/certificate-pdf'

// Public like the certificate page itself: the code is what a learner shares
// with an employer, and anyone holding it can already see the certificate.
// `?edition=gold` is the print file for the gold-stamped copy.
export async function GET(req: Request, ctx: RouteContext<'/verify/[code]/pdf'>) {
  const { code } = await ctx.params
  const gold = new URL(req.url).searchParams.get('edition') === 'gold'

  const cert = await prisma.certificate.findUnique({
    where: { certificateCode: code },
    select: {
      certificateCode: true,
      issuedAt: true,
      user: { select: { name: true } },
      course: { select: { title: true, slug: true, instructor: { select: { name: true } } } },
    },
  })
  if (!cert) return new Response('Certificate not found', { status: 404 })

  const pdf = await renderCertificatePdf({
    learnerName: cert.user.name,
    courseTitle: cert.course.title,
    instructorName: cert.course.instructor.name,
    issuedAt: cert.issuedAt,
    code: cert.certificateCode,
    edition: gold ? 'gold' : 'standard',
  })

  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="USIASDHR-Certificate-${cert.course.slug}${gold ? '-gold' : ''}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
