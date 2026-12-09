'use server'

import { verifyRole } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { refreshCourseEnrollments } from '@/lib/progress'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { Role } from '@prisma/client'

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Every page that shows a course's modules and lessons. */
function revalidateCourseContent(courseId: string) {
  revalidatePath(`/admin/courses/${courseId}/lessons`)
  revalidatePath('/courses', 'layout')
  revalidatePath('/learn', 'layout')
}

/**
 * Cover images must be files in /public (e.g. /courses/foo.webp). next.config
 * allows no remote image hosts, so a full URL would make next/image throw and
 * break every page that shows the course card.
 */
const COVER_IMAGE_ERROR =
  'Use a path to a file in the public folder, such as /courses/my-course.webp. Outside links are not supported.'

function isLocalImagePath(path: string) {
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\')
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ── Course ────────────────────────────────────────────────────────────────────

export async function updateCoursePricing(
  _prevState: { error: string } | null | undefined,
  formData: FormData
) {
  await verifyRole(['ADMIN'])

  const courseId = formData.get('courseId') as string
  const isFree = formData.get('isFree') === 'true'
  const priceRaw = formData.get('price') as string
  const compareAtRaw = formData.get('compareAtPrice') as string

  const price = !isFree && priceRaw ? parseFloat(priceRaw) : null
  if (!isFree && (!price || price <= 0)) return { error: 'Enter a valid price.' }

  const compareAtPrice = !isFree && compareAtRaw ? parseFloat(compareAtRaw) : null
  if (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice <= price!)) {
    return { error: 'The "was" price must be higher than the price you are charging.' }
  }

  await prisma.course.update({
    where: { id: courseId },
    data: { isFree, price: price ?? null, compareAtPrice },
  })

  revalidatePath('/admin/courses')
  revalidatePath('/courses')
  revalidatePath('/')
}

export async function updateCourseDisplay(
  _prevState: { error?: string; success?: boolean } | null | undefined,
  formData: FormData
) {
  await verifyRole(['ADMIN'])

  const courseId = formData.get('courseId') as string
  const coverImage = (formData.get('coverImage') as string)?.trim() || null
  const sortOrder = Number.parseInt(formData.get('sortOrder') as string, 10)

  if (!Number.isFinite(sortOrder)) return { error: 'Display order must be a whole number.' }
  if (coverImage && !isLocalImagePath(coverImage)) return { error: COVER_IMAGE_ERROR }

  await prisma.course.update({
    where: { id: courseId },
    data: { coverImage, sortOrder },
  })

  revalidatePath('/admin/courses')
  revalidatePath('/courses')
  revalidatePath('/')

  return { success: true }
}

export async function toggleCoursePublished(courseId: string, published: boolean) {
  await verifyRole(['ADMIN'])
  await prisma.course.update({ where: { id: courseId }, data: { published } })
  revalidatePath('/admin/courses')
  revalidatePath('/courses')
  revalidatePath('/')
}

type CourseFieldErrors = {
  title?: string[]
  description?: string[]
  category?: string[]
  instructorId?: string[]
  price?: string[]
  coverImage?: string[]
}

type CourseFormState = { errors?: CourseFieldErrors; error?: string } | null | undefined

export async function createCourse(
  _prevState: CourseFormState,
  formData: FormData,
): Promise<CourseFormState> {
  await verifyRole(['ADMIN'])

  const title = (formData.get('title') as string)?.trim()
  const description = (formData.get('description') as string)?.trim()
  const category = (formData.get('category') as string)?.trim()
  const level = (formData.get('level') as string) || 'BEGINNER'
  const instructorId = formData.get('instructorId') as string
  const published = formData.get('published') === 'on'
  const isFree = formData.get('isFree') === 'true'
  const priceRaw = (formData.get('price') as string)?.trim()
  const coverImage = (formData.get('coverImage') as string)?.trim() || null

  const errors: NonNullable<CourseFormState>['errors'] = {}
  if (!title) errors.title = ['Title is required.']
  if (!description) errors.description = ['Description is required.']
  if (!category) errors.category = ['Category is required.']
  if (!instructorId) errors.instructorId = ['Instructor is required.']
  if (!isFree && (!priceRaw || parseFloat(priceRaw) <= 0)) errors.price = ['Enter a valid price.']
  if (coverImage && !isLocalImagePath(coverImage)) errors.coverImage = [COVER_IMAGE_ERROR]
  if (Object.keys(errors).length > 0) return { errors }

  const price = !isFree && priceRaw ? parseFloat(priceRaw) : null

  let slug = slugify(title)
  const taken = await prisma.course.count({ where: { slug } })
  if (taken > 0) slug = `${slug}-${Date.now()}`

  const course = await prisma.course.create({
    data: {
      title,
      slug,
      description,
      category,
      level: level as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED',
      instructorId,
      published,
      isFree,
      price,
      coverImage,
    },
  })

  revalidatePath('/admin/courses')
  revalidatePath('/courses')
  revalidatePath('/')

  redirect(`/admin/courses/${course.id}/lessons`)
}

// ── Module ────────────────────────────────────────────────────────────────────

export async function createModule(formData: FormData) {
  await verifyRole(['ADMIN'])

  const courseId = formData.get('courseId') as string
  const title = (formData.get('title') as string)?.trim()
  if (!courseId || !title) return

  const last = await prisma.module.findFirst({
    where: { courseId },
    orderBy: { order: 'desc' },
    select: { order: true },
  })

  await prisma.module.create({
    data: { courseId, title, order: (last?.order ?? 0) + 1 },
  })

  revalidatePath(`/admin/courses/${courseId}/lessons`)
  redirect(`/admin/courses/${courseId}/lessons`)
}

export async function renameModule(formData: FormData) {
  await verifyRole(['ADMIN'])

  const moduleId = formData.get('moduleId') as string
  const courseId = formData.get('courseId') as string
  const title = (formData.get('title') as string)?.trim()
  if (!moduleId || !courseId || !title) return

  await prisma.module.updateMany({ where: { id: moduleId, courseId }, data: { title } })

  revalidateCourseContent(courseId)
  redirect(`/admin/courses/${courseId}/lessons`)
}

export async function deleteModule(formData: FormData) {
  await verifyRole(['ADMIN'])

  const moduleId = formData.get('moduleId') as string
  const courseId = formData.get('courseId') as string
  if (!moduleId || !courseId) return

  const mod = await prisma.module.findFirst({
    where: { id: moduleId, courseId },
    select: { id: true },
  })
  if (!mod) return

  await prisma.$transaction(async (tx) => {
    // Neither LessonProgress nor QuizAttempt cascades from its parent, so they
    // must go first. Attempt answers cascade from the attempt.
    await tx.lessonProgress.deleteMany({ where: { lesson: { moduleId } } })
    await tx.quizAttempt.deleteMany({ where: { quiz: { moduleId } } })
    // Cascades to lessons (and their attachments) and quizzes (questions, options).
    await tx.module.delete({ where: { id: moduleId } })

    // Close the gap so learners don't see "Module 1, Module 3".
    const remaining = await tx.module.findMany({
      where: { courseId },
      orderBy: { order: 'asc' },
      select: { id: true, order: true },
    })
    for (const [index, m] of remaining.entries()) {
      if (m.order !== index + 1) {
        await tx.module.update({ where: { id: m.id }, data: { order: index + 1 } })
      }
    }
  })

  await refreshCourseEnrollments(courseId)
  revalidateCourseContent(courseId)
  redirect(`/admin/courses/${courseId}/lessons`)
}

// ── Lesson ────────────────────────────────────────────────────────────────────

export async function createLesson(formData: FormData) {
  await verifyRole(['ADMIN'])

  const courseId = formData.get('courseId') as string
  const moduleId = formData.get('moduleId') as string
  if (!courseId || !moduleId) return

  const last = await prisma.lesson.findFirst({
    where: { moduleId },
    orderBy: { order: 'desc' },
    select: { order: true },
  })

  const lesson = await prisma.lesson.create({
    data: { moduleId, title: 'New lesson', order: (last?.order ?? 0) + 1 },
  })

  redirect(`/admin/courses/${courseId}/lessons/${lesson.id}`)
}

export async function updateLesson(
  _prevState: { error: string } | null | undefined,
  formData: FormData
) {
  await verifyRole(['ADMIN'])

  const lessonId = formData.get('lessonId') as string
  const courseId = formData.get('courseId') as string
  const title = (formData.get('title') as string)?.trim()
  const videoUrl = (formData.get('videoUrl') as string)?.trim() || null
  const content = (formData.get('content') as string)?.trim() || null

  if (!title) return { error: 'Title is required.' }

  await prisma.lesson.update({
    where: { id: lessonId },
    data: { title, videoUrl, content },
  })

  revalidatePath(`/admin/courses/${courseId}/lessons`)
  revalidatePath('/learn', 'layout')

  redirect(`/admin/courses/${courseId}/lessons`)
}

export async function deleteLesson(formData: FormData) {
  await verifyRole(['ADMIN'])

  const lessonId = formData.get('lessonId') as string
  const courseId = formData.get('courseId') as string
  if (!lessonId || !courseId) return

  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, module: { courseId } },
    select: { moduleId: true },
  })
  if (!lesson) return

  await prisma.$transaction(async (tx) => {
    // LessonProgress has no cascade from Lesson, so a lesson anyone has
    // completed cannot be deleted until its progress rows are gone.
    await tx.lessonProgress.deleteMany({ where: { lessonId } })
    await tx.lesson.delete({ where: { id: lessonId } }) // attachments cascade

    const remaining = await tx.lesson.findMany({
      where: { moduleId: lesson.moduleId },
      orderBy: { order: 'asc' },
      select: { id: true, order: true },
    })
    for (const [index, l] of remaining.entries()) {
      if (l.order !== index + 1) {
        await tx.lesson.update({ where: { id: l.id }, data: { order: index + 1 } })
      }
    }
  })

  // Progress percentages were computed against the old lesson count.
  await refreshCourseEnrollments(courseId)
  revalidateCourseContent(courseId)
  redirect(`/admin/courses/${courseId}/lessons`)
}

// ── Quiz ──────────────────────────────────────────────────────────────────────

export async function createQuiz(formData: FormData) {
  await verifyRole(['ADMIN'])

  const courseId = formData.get('courseId') as string
  const moduleId = formData.get('moduleId') as string
  if (!courseId || !moduleId) return

  const quiz = await prisma.quiz.create({
    data: { moduleId, title: 'New quiz', passingScore: 70, maxAttempts: 3 },
  })

  redirect(`/admin/courses/${courseId}/quizzes/${quiz.id}`)
}

export async function updateQuiz(formData: FormData) {
  await verifyRole(['ADMIN'])

  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string
  const title = (formData.get('title') as string)?.trim()
  const passingScore = parseInt(formData.get('passingScore') as string, 10)
  const maxAttempts = parseInt(formData.get('maxAttempts') as string, 10)

  if (!title || isNaN(passingScore) || isNaN(maxAttempts)) return

  await prisma.quiz.update({
    where: { id: quizId },
    data: {
      title,
      passingScore: Math.max(1, Math.min(100, passingScore)),
      maxAttempts: Math.max(1, maxAttempts),
    },
  })

  revalidatePath(`/admin/courses/${courseId}/lessons`)
  redirect(`/admin/courses/${courseId}/quizzes/${quizId}`)
}

export async function deleteQuiz(formData: FormData) {
  await verifyRole(['ADMIN'])

  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string

  // QuizAttempt does not cascade from Quiz, so a quiz anyone has taken cannot
  // be deleted until its attempts are gone (their answers cascade).
  await prisma.$transaction([
    prisma.quizAttempt.deleteMany({ where: { quizId } }),
    prisma.quiz.delete({ where: { id: quizId } }),
  ])
  await refreshCourseEnrollments(courseId)

  revalidatePath(`/admin/courses/${courseId}/lessons`)
  redirect(`/admin/courses/${courseId}/lessons`)
}

// ── Question ──────────────────────────────────────────────────────────────────

export async function addQuestion(formData: FormData) {
  await verifyRole(['ADMIN'])

  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string
  const text = (formData.get('text') as string)?.trim()
  if (!quizId || !courseId || !text) return

  const last = await prisma.question.findFirst({
    where: { quizId },
    orderBy: { order: 'desc' },
    select: { order: true },
  })

  const question = await prisma.question.create({
    data: { quizId, text, order: (last?.order ?? 0) + 1 },
  })

  redirect(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${question.id}`)
}

export async function updateQuestion(formData: FormData) {
  await verifyRole(['ADMIN'])

  const questionId = formData.get('questionId') as string
  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string
  const text = (formData.get('text') as string)?.trim()
  if (!text) return

  await prisma.question.update({ where: { id: questionId }, data: { text } })

  revalidatePath(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
  redirect(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
}

export async function deleteQuestion(formData: FormData) {
  await verifyRole(['ADMIN'])

  const questionId = formData.get('questionId') as string
  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string

  // Learners' recorded answers block the delete; scores already given stand.
  await prisma.$transaction([
    prisma.quizAttemptAnswer.deleteMany({ where: { questionId } }),
    prisma.question.delete({ where: { id: questionId } }),
  ])

  revalidatePath(`/admin/courses/${courseId}/quizzes/${quizId}`)
  redirect(`/admin/courses/${courseId}/quizzes/${quizId}`)
}

// ── Course deletion ───────────────────────────────────────────────────────────

export async function deleteCourse(formData: FormData) {
  await verifyRole(['ADMIN'])

  const courseId = formData.get('courseId') as string
  const confirmTitle = (formData.get('confirmTitle') as string)?.trim()

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { title: true },
  })
  if (!course || confirmTitle !== course.title) return

  await prisma.$transaction([
    // LessonProgress has no cascade from Enrollment or Lesson — must go first
    prisma.lessonProgress.deleteMany({ where: { enrollment: { courseId } } }),
    prisma.enrollment.deleteMany({ where: { courseId } }),
    prisma.certificate.deleteMany({ where: { courseId } }),
    // QuizAttemptAnswer cascades from QuizAttempt, so delete attempts first
    prisma.quizAttempt.deleteMany({ where: { quiz: { module: { courseId } } } }),
    // Payment.courseId is NOT NULL and has no cascade — must delete before course
    prisma.payment.deleteMany({ where: { courseId } }),
    // Course delete cascades: Module → Lesson → Attachment; Quiz → Question → Option; Coupon
    prisma.course.delete({ where: { id: courseId } }),
  ])

  revalidatePath('/admin/courses')
  revalidatePath('/courses')
  revalidatePath('/')
  redirect('/admin/courses')
}

// ── Option ────────────────────────────────────────────────────────────────────

export async function addOption(formData: FormData) {
  await verifyRole(['ADMIN'])

  const questionId = formData.get('questionId') as string
  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string
  const text = (formData.get('text') as string)?.trim()
  if (!questionId || !text) return

  await prisma.questionOption.create({
    data: { questionId, text, isCorrect: false },
  })

  revalidatePath(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
  redirect(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
}

export async function deleteOption(formData: FormData) {
  await verifyRole(['ADMIN'])

  const optionId = formData.get('optionId') as string
  const questionId = formData.get('questionId') as string
  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string

  // Learners' recorded answers block the delete; scores already given stand.
  await prisma.$transaction([
    prisma.quizAttemptAnswer.deleteMany({ where: { optionId } }),
    prisma.questionOption.delete({ where: { id: optionId } }),
  ])

  revalidatePath(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
  redirect(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
}

export async function setCorrectOption(formData: FormData) {
  await verifyRole(['ADMIN'])

  const optionId = formData.get('optionId') as string
  const questionId = formData.get('questionId') as string
  const quizId = formData.get('quizId') as string
  const courseId = formData.get('courseId') as string

  await prisma.$transaction([
    prisma.questionOption.updateMany({
      where: { questionId },
      data: { isCorrect: false },
    }),
    prisma.questionOption.update({
      where: { id: optionId },
      data: { isCorrect: true },
    }),
  ])

  revalidatePath(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
  redirect(`/admin/courses/${courseId}/quizzes/${quizId}/questions/${questionId}`)
}

// ── Users ─────────────────────────────────────────────────────────────────────

const ROLES: Role[] = ['STUDENT', 'INSTRUCTOR', 'ADMIN']

export async function updateUserRole(formData: FormData) {
  const session = await verifyRole(['ADMIN'])

  const userId = formData.get('userId') as string
  const role = formData.get('role') as Role
  if (!userId || !ROLES.includes(role)) return

  // Admins cannot change their own role, so whoever is acting always keeps
  // admin access and the site can never be left with no admin at all.
  if (userId === session.user.id) return

  await prisma.user.update({ where: { id: userId }, data: { role } })

  revalidatePath('/admin/users')
  revalidatePath('/admin/courses/new') // instructor picker lists INSTRUCTOR users
}

export async function deleteUser(formData: FormData) {
  const session = await verifyRole(['ADMIN'])

  const userId = formData.get('userId') as string
  if (!userId || userId === session.user.id) return

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      _count: {
        select: {
          courses: true,
          payments: { where: { status: 'COMPLETED' } },
        },
      },
    },
  })
  // Course.instructorId is NOT NULL, and completed payments are the money
  // record — neither may disappear with a user. The page hides Delete for these.
  if (!user || user._count.courses > 0 || user._count.payments > 0) return

  await prisma.$transaction([
    // LessonProgress references Enrollment without a cascade — must go first
    prisma.lessonProgress.deleteMany({ where: { userId } }),
    prisma.enrollment.deleteMany({ where: { userId } }),
    prisma.certificate.deleteMany({ where: { userId } }),
    // QuizAttemptAnswer cascades from QuizAttempt
    prisma.quizAttempt.deleteMany({ where: { userId } }),
    // Only PENDING / FAILED payments can be left at this point
    prisma.payment.deleteMany({ where: { userId } }),
    prisma.module.updateMany({ where: { instructorId: userId }, data: { instructorId: null } }),
    // PasswordResetToken cascades from User
    prisma.user.delete({ where: { id: userId } }),
  ])

  revalidatePath('/admin/users')
  revalidatePath('/admin/courses/new')
}
