import { useEffect, useState } from 'react'
import { fetchUsers, type UsersResponse } from './api.ts'
import UserTable from './UserTable.tsx'

export default function App() {
  const [data, setData] = useState<UsersResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchUsers(controller.signal)
      .then(setData)
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err.message)
      })
    return () => controller.abort()
  }, [attempt])

  function retry() {
    setError(null)
    setAttempt(attempt + 1)
  }

  return (
    <main className="mx-auto max-w-6xl p-6 text-sm text-gray-900">
      <h1 className="mb-4 text-xl font-semibold">User access review</h1>
      {error ? (
        <div role="alert" className="border border-red-300 bg-red-50 p-4">
          <p className="font-medium">Could not load users.</p>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 cursor-pointer border border-gray-400 bg-white px-3 py-1 hover:bg-gray-100"
          >
            Retry
          </button>
        </div>
      ) : data ? (
        <UserTable users={data.users} />
      ) : (
        <p role="status">Loading users…</p>
      )}
    </main>
  )
}
