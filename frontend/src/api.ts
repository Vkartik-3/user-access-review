export interface DateWarning {
  field: 'passwordChangedAt' | 'lastAccessAt'
  message: string
}

export interface User {
  id: number
  name: string
  createdAt: string
  passwordChangedAt: string
  daysSincePasswordChange: number | null
  passwordStale: boolean
  lastAccessAt: string
  daysSinceAccess: number | null
  inactive: boolean
  mfaEnabled: boolean
  warnings: DateWarning[]
}

export interface UsersResponse {
  asOf: string
  limits: { maxPasswordAgeDays: number; inactiveAfterDays: number }
  users: User[]
}

export async function fetchUsers(signal: AbortSignal, asOf?: string): Promise<UsersResponse> {
  const res = await fetch(asOf ? `/api/users?asOf=${asOf}` : '/api/users', { signal })
  if (!res.ok) {
    throw new Error(`The server returned status ${res.status}.`)
  }
  return res.json()
}
