// @vitest-environment jsdom
// Integrasi Event & Workshop dengan backend (/api/events).

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  eventRegistrationAvailable,
  eventSavingAvailable,
  formatEventTimeRange,
  hasEventEnded,
  isEventFull,
  remainingSlots,
} from '../utils/eventFormat'
import { getEventDetail, listAllEvents, toCareerEvent } from './eventsApi'

function remoteEvent(index: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    title: `Event ${index}`,
    category: 'Workshop',
    eventType: 'Online',
    startDateTime: '2026-12-02T03:00:00.000Z',
    status: 'PUBLISHED',
    ...overrides,
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function listResponse(events: unknown[], page: number, total: number) {
  return jsonResponse({
    success: true,
    message: 'ok',
    data: {
      events,
      pagination: { page, pageSize: 100, total, totalPages: Math.ceil(total / 100) },
    },
  })
}

function mockFetch(handler: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) =>
    handler(String(input), init),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('events API', () => {
  it('loads every page publicly (without a token) and maps backend data', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => remoteEvent(index + 1))
    const secondPage = [remoteEvent(101, { category: 'Seminar Karier', eventType: null })]
    const fetchMock = mockFetch((url) =>
      url.includes('page=2') ? listResponse(secondPage, 2, 101) : listResponse(firstPage, 1, 101),
    )

    const events = await listAllEvents()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/events\?page=1&pageSize=100$/)
    expect(new Headers(init?.headers).has('Authorization')).toBe(false)
    expect(events).toHaveLength(101)
    expect(events[0]).toMatchObject({
      title: 'Event 1',
      category: 'workshop',
      location: 'Online',
      startsAt: '2026-12-02T03:00:00.000Z',
      endsAt: null,
      capacity: null,
      participation: { isRegistered: false, isSaved: false },
    })
    expect(events[100]).toMatchObject({ category: 'webinar', location: '' })
  })

  it('keeps unknown backend categories with their original label', () => {
    const event = toCareerEvent(remoteEvent(5, { category: 'Mentoring', eventType: null }) as never)
    expect(event.category).toBe('other')
    expect(event.categoryLabel).toBe('Mentoring')
  })

  it('maps the category from eventType when category is empty', () => {
    const event = toCareerEvent(remoteEvent(6, { category: null, eventType: 'Job Fair' }) as never)
    expect(event).toMatchObject({ category: 'career-fair', location: '' })
  })

  it('loads a single event detail', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse({ success: true, message: 'ok', data: remoteEvent(7) }),
    )

    const event = await getEventDetail('00000000-0000-4000-8000-000000000007')

    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /\/api\/events\/00000000-0000-4000-8000-000000000007$/,
    )
    expect(event?.title).toBe('Event 7')
  })

  it.each([404, 400])('returns null when the backend answers %i', async (status) => {
    mockFetch(() =>
      jsonResponse({ success: false, message: 'Event tidak ditemukan.', errors: null }, status),
    )

    await expect(getEventDetail('tidak-ada')).resolves.toBeNull()
  })
})

describe('event helpers with partial backend data', () => {
  const event = { startsAt: '2026-12-02T07:00:00.000Z', endsAt: null }

  it('formats a single start time when the end time is unknown', () => {
    expect(formatEventTimeRange(event)).toBe('14:00 WIB')
  })

  it('treats unknown quota as neither full nor limited', () => {
    expect(remainingSlots({ capacity: null, registeredCount: null })).toBeNull()
    expect(isEventFull({ capacity: null, registeredCount: null })).toBe(false)
  })

  it('uses the start time to decide whether the event has ended', () => {
    expect(hasEventEnded(event, Date.parse('2026-12-03T00:00:00.000Z'))).toBe(true)
    expect(hasEventEnded(event, Date.parse('2026-12-01T00:00:00.000Z'))).toBe(false)
  })

  it('enables registration (backend endpoint exists) but keeps saving disabled', () => {
    expect(eventRegistrationAvailable).toBe(true)
    expect(eventSavingAvailable).toBe(false)
  })
})
