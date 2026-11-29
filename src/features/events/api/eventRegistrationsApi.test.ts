// @vitest-environment jsdom
// Pendaftaran event (/api/events/:id/registrations & turunannya).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthApiError, authSessionStorageKey } from '../../auth/api/authApi'
import {
  cancelEventRegistration,
  eventRegistrationErrorMessage,
  listEventRegistrants,
  listMyEventRegistrationIds,
  registerForEvent,
} from './eventRegistrationsApi'

const eventId = '00000000-0000-4000-8000-0000000000a1'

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

describe('event registrations API', () => {
  it('registers and cancels with the session token', async () => {
    const fetchMock = mockFetch((_url, init) =>
      init.method === 'DELETE'
        ? ok({ eventId })
        : ok({ eventId, registeredAt: '2026-11-29T01:00:00.000Z' }, 201),
    )

    await registerForEvent(eventId)
    await cancelEventRegistration(eventId)

    const calls = fetchMock.mock.calls.map(([url, init]) => [
      init?.method,
      String(url).replace(/^.*\/api/, '/api'),
      new Headers(init?.headers).get('Authorization'),
    ])
    expect(calls).toEqual([
      ['POST', `/api/events/${eventId}/registrations`, 'Bearer test-access-token'],
      ['DELETE', `/api/events/${eventId}/registrations`, 'Bearer test-access-token'],
    ])
  })

  it('returns the ids of events the applicant registered for', async () => {
    mockFetch(() =>
      ok({ registrations: [{ eventId, registeredAt: '2026-11-29T01:00:00.000Z' }] }),
    )

    const ids = await listMyEventRegistrationIds()

    expect([...ids]).toEqual([eventId])
  })

  it('lists registrants of a company event', async () => {
    const fetchMock = mockFetch(() =>
      ok({
        registrants: [
          { id: 'r1', fullName: 'Anisa', headline: null, registeredAt: '2026-11-29T01:00:00.000Z' },
        ],
        total: 1,
      }),
    )

    const registrants = await listEventRegistrants(eventId)

    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      new RegExp(`/api/company/events/${eventId}/registrations$`),
    )
    expect(registrants.map((registrant) => registrant.fullName)).toEqual(['Anisa'])
  })

  it('surfaces the backend reason when registration is closed', async () => {
    mockFetch(() =>
      jsonResponse(
        {
          success: false,
          message: 'Pendaftaran event sudah ditutup karena event telah dimulai.',
          errors: null,
        },
        400,
      ),
    )

    await expect(registerForEvent(eventId)).rejects.toThrow(
      'Pendaftaran event sudah ditutup karena event telah dimulai.',
    )
  })

  it('explains a missing database migration (HTTP 503)', () => {
    expect(eventRegistrationErrorMessage(new AuthApiError('x', 503))).toMatch(/migration/)
  })
})
