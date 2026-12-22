import type { DateWarning, User, UsersResponse } from './api.ts'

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

function DateCell({ date, warning }: { date: string; warning?: DateWarning }) {
  return (
    <td>
      {formatDate(date)}
      {warning && <p className="text-xs text-red-700">{warning.message}</p>}
    </td>
  )
}

function DaysCell({ days, label }: { days: number | null; label: string | null }) {
  return (
    <td className={label ? 'bg-amber-100' : ''}>
      <span className="inline-block w-9 text-right tabular-nums">{days ?? 'N/A'}</span>{' '}
      {label && <span className="ml-1 font-semibold text-amber-900">{label}</span>}
      {days === null && <span className="ml-1 text-xs text-gray-600">After review date</span>}
    </td>
  )
}

interface Props {
  users: User[]
  limits: UsersResponse['limits']
}

export default function UserTable({ users, limits }: Props) {
  return (
    <div className="overflow-x-auto border border-gray-300">
      <table className="w-full min-w-240 table-fixed text-left whitespace-nowrap [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2">
        <thead className="bg-gray-100 align-top">
          <tr>
            <th scope="col">Human User</th>
            <th scope="col" className="w-28">Create Date</th>
            <th scope="col" className="w-48">Password Changed Date</th>
            <th scope="col" className="w-42">
              Days since change
              <p className="text-xs font-normal text-gray-600">Stale after {limits.maxPasswordAgeDays} days</p>
            </th>
            <th scope="col" className="w-42">Last Access Date</th>
            <th scope="col" className="w-42">
              Days since access
              <p className="text-xs font-normal text-gray-600">Inactive from {limits.inactiveAfterDays} days</p>
            </th>
            <th scope="col" className="w-14">MFA</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.name} className="border-t border-gray-200 align-top">
              <td className="font-medium whitespace-normal">{user.name}</td>
              <td>{formatDate(user.createdAt)}</td>
              <DateCell
                date={user.passwordChangedAt}
                warning={user.warnings.find((warning) => warning.field === 'passwordChangedAt')}
              />
              <DaysCell days={user.daysSincePasswordChange} label={user.passwordStale ? 'Stale' : null} />
              <DateCell
                date={user.lastAccessAt}
                warning={user.warnings.find((warning) => warning.field === 'lastAccessAt')}
              />
              <DaysCell days={user.daysSinceAccess} label={user.inactive ? 'Inactive' : null} />
              <td>{user.mfaEnabled ? 'Yes' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
