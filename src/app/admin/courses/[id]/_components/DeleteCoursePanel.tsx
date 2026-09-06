'use client'

import { useState, useTransition } from 'react'
import { deleteCourse } from '@/actions/admin'

type Props = {
  courseId: string
  courseTitle: string
  enrollmentCount: number
  paymentCount: number
}

export default function DeleteCoursePanel({
  courseId,
  courseTitle,
  enrollmentCount,
  paymentCount,
}: Props) {
  const [typed, setTyped] = useState('')
  const [isPending, startTransition] = useTransition()
  const confirmed = typed === courseTitle
  const hasData = enrollmentCount > 0 || paymentCount > 0

  function handleDelete() {
    if (!confirmed || isPending) return
    const formData = new FormData()
    formData.set('courseId', courseId)
    formData.set('confirmTitle', typed)
    startTransition(() => deleteCourse(formData))
  }

  return (
    <section className="border border-red-200 rounded-xl p-6 bg-red-50">
      <h2 className="text-sm font-bold text-red-900 mb-1">Delete course</h2>
      <p className="text-sm text-red-700 mb-4">
        Permanently removes this course, all its modules, lessons, and content. This cannot be undone.
      </p>

      {hasData && (
        <div className="mb-5 rounded-lg border border-red-300 bg-red-100 px-4 py-3 text-sm text-red-800">
          <strong>This course has active data that will also be deleted:</strong>
          <ul className="mt-1 ml-4 list-disc space-y-0.5">
            {enrollmentCount > 0 && (
              <li>
                {enrollmentCount} learner enrollment{enrollmentCount !== 1 ? 's' : ''} (and all
                their progress)
              </li>
            )}
            {paymentCount > 0 && (
              <li>
                {paymentCount} payment record{paymentCount !== 1 ? 's' : ''}
              </li>
            )}
          </ul>
        </div>
      )}

      <label className="block text-sm font-medium text-red-900 mb-1.5">
        Type{' '}
        <span className="font-mono rounded bg-red-100 px-1 py-0.5 text-red-900 select-all">
          {courseTitle}
        </span>{' '}
        to confirm
      </label>
      <input
        type="text"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder="Course title"
        autoComplete="off"
        spellCheck={false}
        className="mb-4 w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500"
      />

      <button
        type="button"
        onClick={handleDelete}
        disabled={!confirmed || isPending}
        className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isPending ? 'Deleting…' : 'Delete course permanently'}
      </button>
    </section>
  )
}
