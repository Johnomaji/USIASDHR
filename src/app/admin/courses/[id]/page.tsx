import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import PricingForm from './_components/PricingForm'
import DisplayForm from './_components/DisplayForm'
import DeleteCoursePanel from './_components/DeleteCoursePanel'
import type { Metadata } from 'next'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const course = await prisma.course.findUnique({ where: { id }, select: { title: true } })
  return { title: course ? `Settings: ${course.title}` : 'Not Found' }
}

export default async function AdminCourseSettingsPage({ params }: Props) {
  const { id } = await params
  const course = await prisma.course.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      isFree: true,
      price: true,
      compareAtPrice: true,
      coverImage: true,
      sortOrder: true,
      _count: { select: { enrollments: true, payments: true } },
    },
  })
  if (!course) notFound()

  return (
    <div className="max-w-lg">
      <Link
        href="/admin/courses"
        className="text-sm text-slate-500 hover:text-slate-700 transition-colors mb-6 inline-block"
      >
        ← Back to courses
      </Link>

      <h1 className="text-xl font-bold text-slate-900 mb-8">{course.title}</h1>

      <section className="mb-10">
        <h2 className="text-sm font-bold text-slate-900 mb-1">Pricing</h2>
        <p className="text-sm text-slate-500 mb-6">
          Set whether this course is free or requires payment.
        </p>
        <PricingForm
          courseId={course.id}
          initialIsFree={course.isFree}
          initialPrice={course.price ? Number(course.price) : null}
          initialCompareAtPrice={course.compareAtPrice ? Number(course.compareAtPrice) : null}
        />
      </section>

      <section className="border-t border-slate-200 pt-10 mb-10">
        <h2 className="text-sm font-bold text-slate-900 mb-1">Display</h2>
        <p className="text-sm text-slate-500 mb-6">
          Control the thumbnail and where this course appears in listings.
        </p>
        <DisplayForm
          courseId={course.id}
          initialCoverImage={course.coverImage}
          initialSortOrder={course.sortOrder}
        />
      </section>

      <DeleteCoursePanel
        courseId={course.id}
        courseTitle={course.title}
        enrollmentCount={course._count.enrollments}
        paymentCount={course._count.payments}
      />
    </div>
  )
}
