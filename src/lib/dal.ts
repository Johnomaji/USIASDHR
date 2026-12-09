import 'server-only'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import type { Role } from '@prisma/client'

export const getSession = cache(async () => {
  const session = await auth()
  // When Auth.js fails (e.g. AUTH_TRUST_HOST missing off Vercel) it can return
  // an object with no user. Treat that as signed out rather than letting every
  // page that reads session.user crash.
  return session?.user?.id ? session : null
})

export const verifySession = cache(async () => {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  return session
})

export const verifyRole = cache(async (allowedRoles: Role[]) => {
  const session = await verifySession()
  // The session token keeps the role it had at sign-in. Re-read it so that
  // demoting or deleting a user takes effect immediately, not at token expiry.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  })
  if (!user || !allowedRoles.includes(user.role)) redirect('/')
  return session
})
