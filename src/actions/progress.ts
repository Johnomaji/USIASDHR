'use server'

import { verifySession } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { refreshEnrollment } from '@/lib/progress'
import { redirect } from 'next/navigation'

export async function markLessonComplete(formData: FormData) {
  const session = await verifySession()
  const lessonId = formData.get('lessonId') as string
  const courseSlug = formData.get('courseSlug') as string
  const nextHref = formData.get('nextHref') as string

  if (!lessonId || !courseSlug) return

  const enrollment = await prisma.enrollment.findFirst({
    where: { userId: session.user.id, course: { slug: courseSlug } },
    select: { id: true, courseId: true },
  })
  if (!enrollment) redirect('/dashboard')

  // The lesson id comes from the form: make sure it belongs to the course the
  // learner is enrolled in, so progress can't be recorded on other courses.
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, module: { courseId: enrollment.courseId } },
    select: { id: true },
  })
  if (!lesson) redirect(`/learn/${courseSlug}`)

  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
    update: { completed: true, completedAt: new Date() },
    create: {
      userId: session.user.id,
      lessonId,
      enrollmentId: enrollment.id,
      completed: true,
      completedAt: new Date(),
    },
  })

  await refreshEnrollment({
    id: enrollment.id,
    userId: session.user.id,
    courseId: enrollment.courseId,
  })

  // Only allow redirects to internal /learn/* paths to prevent open redirect
  const safeHref = nextHref?.startsWith('/learn/') ? nextHref : null
  if (safeHref) redirect(safeHref)

  // The last lesson of the course: show the certificate it just earned, if any.
  const certificate = await prisma.certificate.findUnique({
    where: { userId_courseId: { userId: session.user.id, courseId: enrollment.courseId } },
    select: { certificateCode: true },
  })
  redirect(certificate ? `/verify/${certificate.certificateCode}` : '/dashboard')
}
