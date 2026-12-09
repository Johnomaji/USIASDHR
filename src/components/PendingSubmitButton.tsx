'use client'

import { useFormStatus } from 'react-dom'

type Props = {
  pendingText: string
  className?: string
  children: React.ReactNode
}

/**
 * A submit button that locks and says what is happening while its form's
 * server action runs. Saving progress or scoring a quiz can take several
 * seconds against the database, and without feedback learners tap again,
 * which on a quiz would spend a second attempt.
 */
export default function PendingSubmitButton({ pendingText, className, children }: Props) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`${className ?? ''} disabled:opacity-60 disabled:cursor-wait`}
    >
      {pending ? pendingText : children}
    </button>
  )
}
