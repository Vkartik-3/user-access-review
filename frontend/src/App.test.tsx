import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { User } from './api.ts'
import App from './App.tsx'

const alice: User = {
  id: 1,
  name: 'Alice',
  createdAt: '2020-10-01',
  passwordChangedAt: '2021-10-01',
  daysSincePasswordChange: 1325,
  passwordStale: true,
  lastAccessAt: '2025-05-08',
  daysSinceAccess: 10,
  inactive: false,
  mfaEnabled: true,
  warnings: [],
}
// Over both limits but only flagged inactive: the page must trust the flags.
const bob: User = {
  ...alice,
  id: 2,
  name: 'Bob',
  daysSincePasswordChange: 999,
  passwordStale: false,
  daysSinceAccess: 134,
  inactive: true,
  mfaEnabled: false,
}
const carol: User = {
  ...alice,
  id: 3,
  name: 'Carol',
  daysSincePasswordChange: 20,
  passwordStale: false,
  daysSinceAccess: null,
  warnings: [{ field: 'passwordChangedAt', message: 'Before account creation' }],
}

const today = '2025-05-18'

function reply(url: string, users = [alice, bob, carol]) {
  const asOf = new URL(url, 'http://test').searchParams.get('asOf') ?? today
  return Response.json({ asOf, limits: { maxPasswordAgeDays: 400, inactiveAfterDays: 60 }, users })
}

function mockFetch(respond: (url: string, signal: AbortSignal) => Response | Promise<Response>) {
  const fetch = vi.fn(async (url: string, init: { signal: AbortSignal }) => respond(url, init.signal))
  vi.stubGlobal('fetch', fetch)
  return { lastUrl: () => fetch.mock.lastCall?.[0], count: () => fetch.mock.calls.length }
}

function names() {
  return screen.getAllByRole('row').slice(1).map((row) => row.textContent?.match(/^(Alice|Bob|Carol)/)?.[0])
}

function cell(name: string, column: string) {
  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
  const row = screen.getByRole('row', { name: new RegExp(`^${name}`) })
  return within(row).getAllByRole('cell')[headers.findIndex((text) => text?.startsWith(column))].textContent?.trim()
}

const dateInput = () => screen.getByLabelText<HTMLInputElement>('As of (UTC)')
const pickDate = (value: string) => fireEvent.change(dateInput(), { target: { value } })

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('the MFA filter shows the right users and leaves the summary alone', async () => {
  mockFetch((url) => reply(url))
  render(<App />)
  await screen.findByRole('table')
  const summary = ['All users 3', 'Stale passwords 1', 'Inactive 1', 'Without MFA 1', 'Date problems 1']
  const shownSummary = () =>
    within(screen.getByRole('group')).getAllByRole('button').map((button) => button.textContent)
  expect(names()).toEqual(['Alice', 'Bob', 'Carol'])
  expect(shownSummary()).toEqual(summary)
  screen.getByText('Showing 3 of 3')

  const filter = screen.getByLabelText('MFA')
  fireEvent.change(filter, { target: { value: 'enabled' } })
  expect(names()).toEqual(['Alice', 'Carol'])
  fireEvent.change(filter, { target: { value: 'disabled' } })
  expect(names()).toEqual(['Bob'])
  screen.getByText('Showing 1 of 3')
  expect(shownSummary()).toEqual(summary)
})

test('the counts filter the table, combine with MFA, and All users clears them', async () => {
  mockFetch((url) => reply(url))
  render(<App />)
  await screen.findByRole('table')
  const count = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label}`) })
  const mfa = screen.getByLabelText<HTMLSelectElement>('MFA')

  fireEvent.click(count('Date problems'))
  expect(names()).toEqual(['Carol'])
  expect(count('Date problems').getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(count('Date problems'))
  expect(names()).toEqual(['Alice', 'Bob', 'Carol'])

  fireEvent.click(count('Without MFA'))
  expect(mfa.value).toBe('disabled')
  fireEvent.click(count('Inactive'))
  expect(names()).toEqual(['Bob'])
  fireEvent.click(count('Stale passwords'))
  screen.getByText('No users match these filters.')

  fireEvent.click(count('All users'))
  expect(names()).toEqual(['Alice', 'Bob', 'Carol'])
  expect(mfa.value).toBe('all')
})

test('two users with the same name both show, before and after filtering', async () => {
  const consoleError = vi.spyOn(console, 'error')
  mockFetch((url) => reply(url, [alice, { ...bob, name: 'Alice' }]))
  render(<App />)
  await screen.findByRole('table')
  expect(names()).toEqual(['Alice', 'Alice'])

  const filter = screen.getByLabelText('MFA')
  fireEvent.change(filter, { target: { value: 'disabled' } })
  expect(names()).toEqual(['Alice'])
  fireEvent.change(filter, { target: { value: 'all' } })
  expect(names()).toEqual(['Alice', 'Alice'])
  screen.getByText('1325')
  screen.getByText('999')
  expect(consoleError).not.toHaveBeenCalled()
})

test('says so when no user matches the filter', async () => {
  mockFetch((url) => reply(url, [alice]))
  render(<App />)
  await screen.findByRole('table')
  fireEvent.change(screen.getByLabelText('MFA'), { target: { value: 'disabled' } })
  screen.getByText('No users match these filters.')
})

test('stale and inactive labels appear only where the API flags them', async () => {
  mockFetch((url) => reply(url))
  render(<App />)
  await screen.findByRole('table')
  expect(cell('Alice', 'Days since change')).toBe('1325 Stale')
  expect(cell('Alice', 'Days since access')).toBe('10')
  expect(cell('Bob', 'Days since change')).toBe('999')
  expect(cell('Bob', 'Days since access')).toBe('134 Inactive')
})

test('a null day count shows as N/A, and a warning shows under the date it is about', async () => {
  mockFetch((url) => reply(url))
  render(<App />)
  await screen.findByRole('table')
  expect(cell('Carol', 'Days since access')).toBe('N/A After review date')
  expect(cell('Carol', 'Password Changed Date')).toBe('Oct 1 2021Before account creation')
  expect(cell('Carol', 'Last Access Date')).toBe('May 8 2025')
})

test('the column headings show the limits from the API', async () => {
  mockFetch((url) => reply(url))
  render(<App />)
  await screen.findByRole('table')
  screen.getByText('Stale after 400 days')
  screen.getByText('Inactive from 60 days')
})

test('changing the date requests it, and Today requests no asOf', async () => {
  const server = mockFetch((url) => reply(url))
  render(<App />)
  await screen.findByRole('table')
  expect(server.lastUrl()).toBe('/api/users')
  expect(dateInput().value).toBe(today)

  pickDate('2024-01-31')
  expect(server.lastUrl()).toBe('/api/users?asOf=2024-01-31')
  fireEvent.blur(dateInput())
  expect(dateInput().value).toBe('2024-01-31')

  fireEvent.click(screen.getByRole('button', { name: 'Today' }))
  expect(server.lastUrl()).toBe('/api/users')
  await vi.waitFor(() => expect(dateInput().value).toBe(today))
})

test('a cleared or half-typed date sends nothing and the current date comes back', async () => {
  const server = mockFetch((url) => reply(url))
  render(<App />)
  await screen.findByRole('table')

  for (const value of ['', '0202-05-18']) {
    pickDate(value)
    expect(dateInput().value).toBe(value)
    fireEvent.blur(dateInput())
    expect(dateInput().value).toBe(today)
  }
  expect(server.count()).toBe(1)
})

test('an older response does not replace a newer one', async () => {
  const finish: Record<string, () => void> = {}
  mockFetch((url, signal) => {
    if (!url.includes('asOf')) return reply(url)
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')))
      finish[url] = () => resolve(reply(url, url.includes('2024') ? [alice] : [bob]))
    })
  })
  render(<App />)
  await screen.findByRole('table')

  pickDate('2024-01-31')
  pickDate('2025-01-31')
  screen.getByText('Updating…')
  finish['/api/users?asOf=2025-01-31']()
  await vi.waitFor(() => expect(names()).toEqual(['Bob']))
  finish['/api/users?asOf=2024-01-31']()
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(names()).toEqual(['Bob'])
  expect(screen.queryByText('Updating…')).toBeNull()
})

test('a failed request shows the error, and Retry asks for the same date', async () => {
  let failing = false
  const failure = () => Response.json({ error: 'broken' }, { status: 500 })
  const server = mockFetch((url) => (failing ? failure() : reply(url)))
  render(<App />)
  await screen.findByRole('table')

  failing = true
  pickDate('2024-01-31')
  await screen.findByText('Could not load users.')
  screen.getByText('The server returned status 500.')
  expect(screen.queryByRole('table')).toBeNull()
  expect(dateInput().value).toBe('2024-01-31')
  screen.getByLabelText('MFA')

  failing = false
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  await screen.findByRole('table')
  expect(server.lastUrl()).toBe('/api/users?asOf=2024-01-31')
  expect(screen.queryByText('Could not load users.')).toBeNull()
})
