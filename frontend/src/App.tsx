import { useEffect, useState } from 'react'
import { fetchUsers, type User, type UsersResponse } from './api.ts'
import UserTable from './UserTable.tsx'

function summarize(users: User[]) {
  const stale = users.filter((user) => user.passwordStale).length
  const inactive = users.filter((user) => user.inactive).length
  const withoutMfa = users.filter((user) => !user.mfaEnabled).length
  return `${users.length} users · ${stale} with stale passwords · ${inactive} inactive · ${withoutMfa} without MFA`
}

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
    <main className="mx-auto max-w-6xl p-6 text-sm text-gray-900">
      <h1 className="text-xl font-semibold">User access review</h1>
      <p className={`mt-1 min-h-5 text-gray-700 ${dimmed}`}>
        {data && summarize(data.users)}
      </p>

      <div className="my-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <label htmlFor="as-of">As of</label>
          <input
            id="as-of"
            type="date"
            // Stops Chrome accepting six-digit years.
            max="9999-12-31"
            value={shownDate}
            onFocus={() => setDraftDate(shownDate)}
            onChange={(event) => changeDate(event.target.value)}
            onBlur={() => setDraftDate(null)}
            className="border border-gray-400 px-2 py-1"
          />
          <button
            type="button"
            onClick={() => load()}
            className="cursor-pointer border border-gray-400 px-3 py-1 hover:bg-gray-100"
          >
            Today
          </button>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="mfa">MFA</label>
          <select
            id="mfa"
            value={mfa}
            onChange={(event) => setMfa(event.target.value)}
            className="border border-gray-400 px-2 py-1"
          >
            <option value="all">All</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
        <p role="status">
          {loading && (
            <span className="transition-opacity delay-150 duration-0 starting:opacity-0">
              {data ? 'Updating…' : 'Loading users…'}
            </span>
          )}
        </p>
      </div>

      {error && (
        <div role="alert" className="border border-red-300 bg-red-50 p-4">
          <p className="font-medium">Could not load users.</p>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={() => load(request.asOf)}
            className="mt-3 cursor-pointer border border-gray-400 bg-white px-3 py-1 hover:bg-gray-100"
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
  )
}
