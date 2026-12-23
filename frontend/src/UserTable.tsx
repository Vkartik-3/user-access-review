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
      {warning && <p className="mt-0.5 text-xs text-red-700">{warning.message}</p>}
    </td>
  )
}

function Badge({ children }: { children: string }) {
  return (
    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900">
      {children}
    </span>
  )
}

function DaysCell({ days, label }: { days: number | null; label: string | null }) {
  return (
    <td>
      <span className="mr-1 inline-block w-9 text-right tabular-nums">{days ?? 'N/A'}</span>{' '}
      {label && <Badge>{label}</Badge>}
      {days === null && <span className="text-xs text-slate-600">After review date</span>}
    </td>
  )
}

interface Props {
  users: User[]
  limits: UsersResponse['limits']
}

export default function UserTable({ users, limits }: Props) {
  return (
    <div className="overflow-x-auto rounded border border-slate-300 bg-white">
      <table className="w-full min-w-270 table-fixed text-left whitespace-nowrap [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3">
        <thead className="bg-slate-100 align-top">
          <tr>
            <th scope="col" className="sticky left-0 bg-slate-100 max-xl:after:absolute max-xl:after:inset-y-0 max-xl:after:right-0 max-xl:after:w-px max-xl:after:bg-slate-300">Human User</th>
            <th scope="col" className="w-32">Create Date</th>
            <th scope="col" className="w-52">Password Changed Date</th>
            <th scope="col" className="w-46">
              Days since change
              <p className="text-xs font-normal text-slate-600">Stale after {limits.maxPasswordAgeDays} days</p>
            </th>
            <th scope="col" className="w-46">Last Access Date</th>
            <th scope="col" className="w-46">
              Days since access
              <p className="text-xs font-normal text-slate-600">Inactive from {limits.inactiveAfterDays} days</p>
            </th>
            <th scope="col" className="w-20">MFA</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.name} className="group border-t border-slate-200 align-top hover:bg-slate-50">
              <td className="sticky left-0 bg-white font-medium whitespace-normal group-hover:bg-slate-50 max-xl:after:absolute max-xl:after:inset-y-0 max-xl:after:right-0 max-xl:after:w-px max-xl:after:bg-slate-300">{user.name}</td>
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
              <td>{user.mfaEnabled ? 'Yes' : <Badge>No</Badge>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
