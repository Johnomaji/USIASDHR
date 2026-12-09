import { prisma } from '@/lib/prisma'
import { verifyRole } from '@/lib/dal'
import { deleteUser, updateUserRole } from '@/actions/admin'
import ConfirmSubmitButton from '@/components/ConfirmSubmitButton'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Users — Admin' }

const roleBadge: Record<string, string> = {
  ADMIN: 'bg-purple-100 text-purple-800',
  INSTRUCTOR: 'bg-blue-100 text-blue-800',
  STUDENT: 'bg-slate-100 text-slate-600',
}

const roleLabel = (role: string) => role.charAt(0) + role.slice(1).toLowerCase()

export default async function AdminUsersPage() {
  const session = await verifyRole(['ADMIN'])

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      _count: {
        select: {
          enrollments: true,
          courses: true,
          payments: { where: { status: 'COMPLETED' } },
        },
      },
    },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Users</h1>
        <span className="text-sm text-slate-500">{users.length} total</span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Name</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Email</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Role</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Change role</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Enrollments</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Joined</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">
                <span className="sr-only">Delete</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                  No users yet.
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id}>
                  <td className="px-5 py-3 font-medium text-slate-900">{user.name}</td>
                  <td className="px-5 py-3 text-slate-500">{user.email}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${roleBadge[user.role]}`}
                    >
                      {roleLabel(user.role)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {user.id === session.user.id ? (
                      <span className="text-xs text-slate-400">You</span>
                    ) : (
                      <form action={updateUserRole} className="flex items-center gap-2">
                        <input type="hidden" name="userId" value={user.id} />
                        <label htmlFor={`role-${user.id}`} className="sr-only">
                          Role for {user.name}
                        </label>
                        <select
                          id={`role-${user.id}`}
                          name="role"
                          defaultValue={user.role}
                          className="px-2 py-1 border border-slate-300 rounded-md text-xs bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          <option value="STUDENT">Student</option>
                          <option value="INSTRUCTOR">Instructor</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                        <ConfirmSubmitButton
                          message={`Change the role of ${user.name} (${user.email})?\n\nAdmins have full control of courses, payments and users.`}
                          className="text-xs font-semibold text-primary-700 hover:text-primary-800"
                        >
                          Save
                        </ConfirmSubmitButton>
                      </form>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-700 tabular-nums">
                    {user._count.enrollments}
                  </td>
                  <td className="px-5 py-3 text-slate-500 text-xs tabular-nums whitespace-nowrap">
                    {new Date(user.createdAt).toLocaleDateString('en-NG', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    {user.id === session.user.id ? null : user._count.courses > 0 ? (
                      <span className="text-xs text-slate-400">Teaches courses</span>
                    ) : user._count.payments > 0 ? (
                      <span className="text-xs text-slate-400">Has paid</span>
                    ) : (
                      <form action={deleteUser}>
                        <input type="hidden" name="userId" value={user.id} />
                        <ConfirmSubmitButton
                          message={`Delete ${user.name} (${user.email})?\n\nTheir account, enrollments and progress will be removed for good. This cannot be undone.`}
                          className="text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          Delete
                        </ConfirmSubmitButton>
                      </form>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
