import type { User } from './api.ts'

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  // API dates parse as midnight UTC, which is the day before in the US.
  timeZone: 'UTC',
})

function formatDate(date: string) {
  return dateFormat.format(new Date(date)).replace(',', '')
}

export default function UserTable({ users }: { users: User[] }) {
  return (
    <div className="overflow-x-auto border border-gray-300">
      <table className="w-full text-left whitespace-nowrap [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2">
        <thead className="bg-gray-100">
          <tr>
            <th scope="col">Human User</th>
            <th scope="col">Create Date</th>
            <th scope="col">Password Changed Date</th>
            <th scope="col" className="text-right">Days since change</th>
            <th scope="col">Last Access Date</th>
            <th scope="col" className="text-right">Days since access</th>
            <th scope="col">MFA</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.name} className="border-t border-gray-200">
              <td className="font-medium">{user.name}</td>
              <td>{formatDate(user.createdAt)}</td>
              <td>{formatDate(user.passwordChangedAt)}</td>
              <td className="text-right tabular-nums">{user.daysSincePasswordChange ?? 'N/A'}</td>
              <td>{formatDate(user.lastAccessAt)}</td>
              <td className="text-right tabular-nums">{user.daysSinceAccess ?? 'N/A'}</td>
              <td>{user.mfaEnabled ? 'Yes' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
