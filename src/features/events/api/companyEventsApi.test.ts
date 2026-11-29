// @vitest-environment jsdom
// Event milik perusahaan (/api/company/events).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthApiError, authSessionStorageKey } from '../../auth/api/authApi'
import {
  companyEventErrorMessage,
  createCompanyEvent,
  deleteCompanyEvent,
  isoToLocalDateTime,
  listAllCompanyEvents,
  localDateTimeToIso,
  updateCompanyEvent,
  updateCompanyEventStatus,
} from './companyEventsApi'

const eventId = '00000000-0000-4000-8000-000000000099'
const remoteEvent = {
  id: eventId,
  title: 'Workshop CV',
  category: 'Workshop',
  eventType: 'Online',
  startDateTime: '2026-12-15T07:00:00+00:00',
  status: 'DRAFT',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function ok(data: unknown, status = 200) {
  return jsonResponse({ success: true, message: 'ok', data }, status)
}

function mockFetch(handler: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) =>
    handler(String(input), init),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  window.sessionStorage.setItem(authSessionStorageKey, 'test-access-token')
})

afterEach(() => {
  window.sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('company events API', () => {
  it('lists company events with the session token', async () => {
    const fetchMock = mockFetch(() =>
      ok({
        events: [remoteEvent],
        pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
      }),
    )

    const events = await listAllCompanyEvents()

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/company\/events\?page=1&pageSize=100$/)
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-access-token')
    expect(events).toEqual([remoteEvent])
  })

  it('creates, updates, publishes, and deletes with the right requests', async () => {
    const fetchMock = mockFetch((url, init) => {
      if (init.method === 'DELETE') return ok({ id: eventId })
      if (url.endsWith('/status')) return ok({ ...remoteEvent, status: 'PUBLISHED' })
      return ok(remoteEvent, init.method === 'POST' ? 201 : 200)
    })
    const input = {
      title: 'Workshop CV',
      category: 'Workshop',
      eventType: null,
      startDateTime: '2026-12-15T14:00:00+07:00',
    }

    await createCompanyEvent(input)
    await updateCompanyEvent({ id: eventId, changes: { title: 'Baru' } })
    const published = await updateCompanyEventStatus({ id: eventId, status: 'PUBLISHED' })
    await deleteCompanyEvent(eventId)

    const calls = fetchMock.mock.calls.map(([url, init]) => [
      init?.method,
      String(url).replace(/^.*\/api/, '/api'),
      init?.body ? JSON.parse(String(init.body)) : undefined,
    ])
    expect(calls).toEqual([
      ['POST', '/api/company/events', input],
      ['PATCH', `/api/company/events/${eventId}`, { title: 'Baru' }],
      ['PATCH', `/api/company/events/${eventId}/status`, { status: 'PUBLISHED' }],
      ['DELETE', `/api/company/events/${eventId}`, undefined],
    ])
    expect(published.status).toBe('PUBLISHED')
  })

  it('surfaces the backend reason when publishing is not allowed', async () => {
    mockFetch(() =>
      jsonResponse(
        {
          success: false,
          message: 'Perusahaan belum terverifikasi untuk memublikasikan event.',
          errors: null,
        },
        403,
      ),
    )

    await expect(updateCompanyEventStatus({ id: eventId, status: 'PUBLISHED' })).rejects.toThrow(
      'Perusahaan belum terverifikasi untuk memublikasikan event.',
    )
  })
})

describe('company event helpers', () => {
  it('explains a missing database migration (HTTP 503)', () => {
    expect(companyEventErrorMessage(new AuthApiError('x', 503))).toMatch(/migration/)
    expect(companyEventErrorMessage(new AuthApiError('Event tidak ditemukan.', 404))).toBe(
      'Event tidak ditemukan.',
    )
  })

  it('round-trips datetime-local values through ISO with an offset', () => {
    const iso = localDateTimeToIso('2026-12-15T14:30')
    expect(iso).toMatch(/^2026-12-15T14:30:00[+-]\d{2}:\d{2}$/)
    expect(isoToLocalDateTime(iso)).toBe('2026-12-15T14:30')
  })
})
