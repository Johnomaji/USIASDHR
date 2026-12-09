'use client'

import { useFormStatus } from 'react-dom'

type Props = {
  message: string
  className?: string
  children: React.ReactNode
}

/**
 * A submit button that asks before letting its form go. Lets a server-rendered
 * <form action={serverAction}> guard a destructive action without becoming a
 * client component itself.
 */
export default function ConfirmSubmitButton({ message, className, children }: Props) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (!confirm(message)) event.preventDefault()
      }}
      className={`${className ?? ''} disabled:opacity-50`}
    >
      {pending ? 'Working…' : children}
    </button>
  )
}
