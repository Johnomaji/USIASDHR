'use server'

import { verifySession } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { maybeIssueCertificate } from '@/lib/certificate'
import { redirect } from 'next/navigation'

export async function submitQuiz(formData: FormData) {
  const session = await verifySession()
  const quizId = formData.get('quizId') as string
  const courseSlug = formData.get('courseSlug') as string

  if (!quizId || !courseSlug) return

  // Both ids come from the form, so confirm the learner is enrolled in the
  // course and that the quiz belongs to it. Otherwise a quiz from a course they
  // never bought could be passed, and could earn that course's certificate.
  const enrollment = await prisma.enrollment.findFirst({
    where: { userId: session.user.id, course: { slug: courseSlug, published: true } },
    select: { courseId: true },
  })
  if (!enrollment) redirect(`/courses/${courseSlug}`)

  // Load quiz with correct answers server-side only
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, module: { courseId: enrollment.courseId } },
    select: {
      passingScore: true,
      maxAttempts: true,
      questions: {
        select: {
          id: true,
          options: { select: { id: true, isCorrect: true } },
        },
      },
    },
  })
  if (!quiz) redirect('/dashboard')

  // Guard against exceeding attempt limit
  const existingCount = await prisma.quizAttempt.count({
    where: { userId: session.user.id, quizId },
  })
  if (existingCount >= quiz.maxAttempts) {
    redirect(`/learn/${courseSlug}/quiz/${quizId}`)
  }

  // Score the submission
  let correct = 0
  const answers: { questionId: string; optionId: string }[] = []

  for (const question of quiz.questions) {
    const selectedId = formData.get(`q-${question.id}`) as string | null
    // Ignore an option that is not one of this question's own; storing it would
    // either fail on the foreign key or record an answer to a different question.
    const option = selectedId ? question.options.find((o) => o.id === selectedId) : undefined
    if (option) {
      answers.push({ questionId: question.id, optionId: option.id })
      if (option.isCorrect) correct++
    }
  }

  const score =
    quiz.questions.length > 0 ? Math.round((correct / quiz.questions.length) * 100) : 0
  const passed = score >= quiz.passingScore

  const attempt = await prisma.quizAttempt.create({
    data: {
      userId: session.user.id,
      quizId,
      score,
      passed,
      answers: {
        create: answers.map((a) => ({ questionId: a.questionId, optionId: a.optionId })),
      },
    },
  })

  if (passed) {
    await maybeIssueCertificate(session.user.id, enrollment.courseId)
  }

  redirect(`/learn/${courseSlug}/quiz/${quizId}?attempt=${attempt.id}`)
}
