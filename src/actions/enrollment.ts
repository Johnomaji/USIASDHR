'use server'

import { verifySession } from '@/lib/dal'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'

export async function enrollInCourse(formData: FormData) {
  const session = await verifySession()
  const courseId = formData.get('courseId') as string
  const slug = formData.get('slug') as string

  if (!courseId || !slug) return

  // The course id comes from the form, so anyone can send a paid course's id
  // here. Only free, published courses may be joined without paying.
  const course = await prisma.course.findUnique({
    where: { id: courseId, published: true },
    select: { slug: true, isFree: true, price: true },
  })
  if (!course) redirect('/courses')
  if (!course.isFree && course.price) redirect(`/courses/${course.slug}`)

  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: session.user.id, courseId } },
    update: {},
    create: { userId: session.user.id, courseId },
  })

  redirect(`/learn/${course.slug}`)
}
