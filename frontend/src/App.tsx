import { useEffect, useState } from 'react'
import { fetchUsers, type User, type UsersResponse } from './api.ts'
import UserTable from './UserTable.tsx'

function Summary({ users }: { users: User[] }) {
  const counts = [
    ['Users', users.length],
    ['Stale passwords', users.filter((user) => user.passwordStale).length],
    ['Inactive', users.filter((user) => user.inactive).length],
    ['Without MFA', users.filter((user) => !user.mfaEnabled).length],
    ['Date problems', users.filter((user) => user.warnings.length > 0).length],
  ]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded border border-slate-300 bg-white px-4 py-3 sm:grid-cols-5">
      {counts.map(([label, count]) => (
        <div key={label}>
          <dt className="text-slate-600">{label}</dt>
          <dd className="text-xl font-semibold tabular-nums">{count}</dd>
        </div>
      ))}
    </dl>
  )
}

const controlStyle = 'h-9 rounded border border-slate-500 bg-white px-3'

export default function App() {
  const [request, setRequest] = useState<{ asOf?: string }>({})
  const [data, setData] = useState<UsersResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [mfa, setMfa] = useState('all')
  // What the date input holds while focused, which may be half typed.
  const [draftDate, setDraftDate] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchUsers(controller.signal, request.asOf)
      .then((response) => {
        setData(response)
        setLoading(false)
      })
      .catch((err: Error) => {
        if (controller.signal.aborted) return
        setData(null)
        setError(err.message)
        setLoading(false)
      })
    return () => controller.abort()
  }, [request])

  function load(asOf?: string) {
    setError(null)
    setLoading(true)
    setRequest({ asOf })
  }

  function changeDate(value: string) {
    setDraftDate(value)
    // Typing the year 2025 passes through 0002, 0020 and 0202.
    if (value && !value.startsWith('0')) load(value)
  }

  // The delay stops fast responses from flashing.
  const dimmed = loading ? 'opacity-50 transition-opacity delay-150 duration-0' : ''
  const shownDate = draftDate ?? request.asOf ?? data?.asOf ?? ''
  const visibleUsers =
    data?.users.filter((user) => mfa === 'all' || user.mfaEnabled === (mfa === 'enabled')) ?? []

  return (
    <div className="min-h-screen bg-slate-50 text-sm text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-5">
          <h1 className="text-xl font-semibold">User access review</h1>
          <p className="mt-1 text-slate-600">
            Find accounts with an old password, no recent access or no MFA.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        <div className={`min-h-18 ${dimmed}`}>{data && <Summary users={data.users} />}</div>

        <div className="mt-5 mb-3 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-2">
            <label htmlFor="as-of">As of (UTC)</label>
            <input
              id="as-of"
              type="date"
              // Stops Chrome accepting six-digit years.
              max="9999-12-31"
              value={shownDate}
              onFocus={() => setDraftDate(shownDate)}
              onChange={(event) => changeDate(event.target.value)}
              onBlur={() => setDraftDate(null)}
              className={controlStyle}
            />
            <button
              type="button"
              onClick={() => load()}
              className={`${controlStyle} cursor-pointer hover:bg-slate-100`}
            >
              Today
            </button>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="mfa">MFA</label>
            <div className="relative">
              <select
                id="mfa"
                value={mfa}
                onChange={(event) => setMfa(event.target.value)}
                className={`${controlStyle} appearance-none pr-9`}
              >
                <option value="all">All</option>
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </select>
              {/* Browsers draw their own arrow against the border, so this replaces it. */}
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="pointer-events-none absolute top-2.5 right-3 size-4 fill-none stroke-current stroke-2"
              >
                <path d="M4 6l4 4 4-4" />
              </svg>
            </div>
          </div>
          {data && (
            <p className="text-slate-600">
              Showing {visibleUsers.length} of {data.users.length}
            </p>
          )}
          <p role="status">
            {loading && (
              <span className="transition-opacity delay-150 duration-0 starting:opacity-0">
                {data ? 'Updating…' : 'Loading users…'}
              </span>
            )}
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded border border-red-300 bg-red-50 p-4">
            <p className="font-medium">Could not load users.</p>
            <p className="mt-1">{error}</p>
            <button
              type="button"
              onClick={() => load(request.asOf)}
              className={`${controlStyle} mt-3 cursor-pointer hover:bg-slate-100`}
            >
              Retry
            </button>
          </div>
        )}
        {data && (
          <div aria-busy={loading} className={dimmed}>
            {visibleUsers.length > 0 ? (
              <UserTable users={visibleUsers} limits={data.limits} />
            ) : (
              <p>No users match this filter.</p>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
