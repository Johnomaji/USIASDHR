import NextAuth, { CredentialsSignin } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import type { Role } from '@prisma/client'
import { clear, clientIp, hit, isLimited } from '@/lib/rate-limit'

const credentialsSchema = z.object({
  // Emails are stored lowercased, so match case-insensitively.
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
})

// Failed sign-ins allowed per window before further attempts are refused.
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES_PER_EMAIL = 5
const MAX_FAILURES_PER_IP = 20

/** Read by the login form via `error.code`; Auth.js may also put it in a URL. */
class TooManyAttempts extends CredentialsSignin {
  code = 'rate_limited'
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      // The limit lives here rather than in the login action because
      // /api/auth/callback/credentials can be called directly, skipping the form.
      async authorize(credentials, request) {
        const parsed = credentialsSchema.safeParse(credentials)
        if (!parsed.success) return null

        const emailKey = `login:email:${parsed.data.email}`
        const ipKey = `login:ip:${clientIp(request.headers)}`
        if (isLimited(emailKey, MAX_FAILURES_PER_EMAIL) || isLimited(ipKey, MAX_FAILURES_PER_IP)) {
          throw new TooManyAttempts()
        }

        const fail = () => {
          hit(emailKey, LOGIN_WINDOW_MS)
          hit(ipKey, LOGIN_WINDOW_MS)
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true,
            name: true,
            email: true,
            hashedPassword: true,
            role: true,
            image: true,
          },
        })

        if (!user) return fail()

        const valid = await bcrypt.compare(parsed.data.password, user.hashedPassword)
        if (!valid) return fail()

        clear(emailKey)

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string
        token.role = user.role
      }
      return token
    },
    session({ session, token }) {
      session.user.id = token.id as string
      session.user.role = token.role as Role
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
})
