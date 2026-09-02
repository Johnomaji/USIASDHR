'use client'

import { useActionState } from 'react'
import { updateCourseDisplay } from '@/actions/admin'

type Props = {
  courseId: string
  initialCoverImage: string | null
  initialSortOrder: number
}

export default function DisplayForm({ courseId, initialCoverImage, initialSortOrder }: Props) {
  const [state, formAction] = useActionState(updateCourseDisplay, null)

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="courseId" value={courseId} />

      <div>
        <label htmlFor="coverImage" className="block text-sm font-semibold text-slate-700 mb-1.5">
          Cover image
        </label>
        <input
          id="coverImage"
          type="text"
          name="coverImage"
          defaultValue={initialCoverImage ?? ''}
          placeholder="/courses/human-rights.webp"
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <p className="mt-1.5 text-xs text-slate-400">
          Path to a file in the public folder, or a full https:// URL. Leave blank for the default
          gradient.
        </p>
      </div>

      <div>
        <label htmlFor="sortOrder" className="block text-sm font-semibold text-slate-700 mb-1.5">
          Display order
        </label>
        <input
          id="sortOrder"
          type="number"
          name="sortOrder"
          step="1"
          defaultValue={initialSortOrder}
          className="w-32 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <p className="mt-1.5 text-xs text-slate-400">
          Lower numbers appear first on the homepage and course list. Ties fall back to oldest
          first.
        </p>
      </div>

      {state?.error && (
        <p className="text-sm text-red-600" aria-live="polite">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="text-sm text-emerald-700" aria-live="polite">
          Saved.
        </p>
      )}

      <button
        type="submit"
        className="px-5 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
      >
        Save display settings
      </button>
    </form>
  )
}
