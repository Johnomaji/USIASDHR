import 'server-only'
import { prisma } from '@/lib/prisma'
import { maybeIssueCertificate } from '@/lib/certificate'

type EnrollmentRef = { id: string; userId: string; courseId: string }

/**
 * Recomputes an enrollment's progress from the lessons the course has now, and
 * issues the certificate if everything is done. Run after a learner completes a
 * lesson, and after an admin removes lessons or quizzes, which can leave a
 * learner finished without them doing anything further.
 */
export async function refreshEnrollment({ id, userId, courseId }: EnrollmentRef) {
  const [totalLessons, completedLessons, current] = await Promise.all([
    prisma.lesson.count({ where: { module: { courseId } } }),
    prisma.lessonProgress.count({
      where: { userId, completed: true, lesson: { module: { courseId } } },
    }),
    prisma.enrollment.findUnique({ where: { id }, select: { completedAt: true } }),
  ])

  const progress = totalLessons > 0 ? (completedLessons / totalLessons) * 100 : 0
  const finished = totalLessons > 0 && completedLessons >= totalLessons

  await prisma.enrollment.update({
    where: { id },
    data: {
      progress,
      // Keep the original completion date when a learner revisits a lesson.
      ...(finished && !current?.completedAt ? { completedAt: new Date() } : {}),
    },
  })

  await maybeIssueCertificate(userId, courseId)
}

/** Refreshes every enrollment in a course, after its content has changed. */
export async function refreshCourseEnrollments(courseId: string) {
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId },
    select: { id: true, userId: true, courseId: true },
  })
  for (const enrollment of enrollments) await refreshEnrollment(enrollment)
}
