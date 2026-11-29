// @vitest-environment jsdom
// Integrasi profil pelamar dengan backend (/api/applicant/profile).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authSessionStorageKey } from '../../auth/api/authApi'
import {
  buildRemoteUpdate,
  loadApplicantProfile,
  saveApplicantProfile,
} from './applicantProfileSource'

const remoteProfile = {
  fullName: 'Anisa Putri',
  headline: 'Data Analyst',
  phoneNumber: '+62 812-0000-1111',
  professionalSummary: null,
}

function envelope(data: unknown, status = 200) {
  return new Response(
    JSON.stringify(
      status < 400
        ? { success: true, message: 'ok', data }
        : { success: false, message: data, errors: null },
    ),
    { status, headers: { 'Content-Type': 'application/json' } },
  )
}

function mockFetch(handler: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) =>
    handler(String(input), init),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

let userCounter = 0
function seed() {
  userCounter += 1
  return { userId: `user-${userCounter}`, fullName: 'Anisa Putri', email: 'anisa@example.com' }
}

beforeEach(() => {
  window.sessionStorage.setItem(authSessionStorageKey, 'test-access-token')
})

afterEach(() => {
  window.sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('buildRemoteUpdate', () => {
  const base = {
    headline: 'Data Analyst',
    fullName: 'Anisa Putri',
    email: 'anisa@example.com',
    phone: '+62 812-0000-1111',
    dateOfBirth: '',
    gender: '' as const,
    nationality: '',
    address: '',
    summary: '',
  }

  it('only sends backend fields that changed and maps empty text to null', () => {
    expect(
      buildRemoteUpdate(base, {
        ...base,
        headline: '  Senior Data Analyst  ',
        phone: '',
        address: 'Jakarta',
      }),
    ).toEqual({ headline: 'Senior Data Analyst', phoneNumber: null })
  })

  it('returns an empty update when only local-only fields changed', () => {
    expect(buildRemoteUpdate(base, { ...base, nationality: 'Indonesia' })).toEqual({})
  })
})

describe('applicant profile backend integration', () => {
  it('loads the profile with the session token and prefers backend values', async () => {
    const fetchMock = mockFetch(() => envelope(remoteProfile))

    const profile = await loadApplicantProfile(seed())

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/applicant\/profile$/)
    expect(init?.method).toBe('GET')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-access-token')
    expect(profile.personal).toMatchObject({
      fullName: 'Anisa Putri',
      headline: 'Data Analyst',
      phone: '+62 812-0000-1111',
      summary: '',
      email: 'anisa@example.com',
    })
  })

  it('PATCHes only changed backend fields and returns the saved values', async () => {
    const account = seed()
    const fetchMock = mockFetch((_url, init) =>
      init.method === 'PATCH'
        ? envelope({ ...remoteProfile, professionalSummary: 'Suka data.' })
        : envelope(remoteProfile),
    )
    const current = await loadApplicantProfile(account)

    const saved = await saveApplicantProfile({
      userId: account.userId,
      current,
      changes: {
        personal: { ...current.personal, summary: 'Suka data.', address: 'Bandung' },
      },
    })

    const patchCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(String(patchCall?.[1]?.body))).toEqual({
      professionalSummary: 'Suka data.',
    })
    expect(saved.personal.summary).toBe('Suka data.')
    expect(saved.personal.address).toBe('Bandung')
  })

  it('does not call the backend when no backend field changed', async () => {
    const account = seed()
    const fetchMock = mockFetch(() => envelope(remoteProfile))
    const current = await loadApplicantProfile(account)

    await saveApplicantProfile({
      userId: account.userId,
      current,
      changes: { skills: ['SQL'] },
    })

    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(false)
  })

  it('surfaces the backend error message and keeps local data unchanged', async () => {
    const account = seed()
    mockFetch((_url, init) =>
      init.method === 'PATCH'
        ? envelope('Input profil applicant tidak valid.', 400)
        : envelope(remoteProfile),
    )
    const current = await loadApplicantProfile(account)

    await expect(
      saveApplicantProfile({
        userId: account.userId,
        current,
        changes: { personal: { ...current.personal, headline: 'Baru', address: 'Surabaya' } },
      }),
    ).rejects.toThrow('Input profil applicant tidak valid.')

    const reloaded = await loadApplicantProfile(account)
    expect(reloaded.personal.address).not.toBe('Surabaya')
  })

  it('asks the user to log in again when there is no session token', async () => {
    window.sessionStorage.clear()
    mockFetch(() => envelope(remoteProfile))

    await expect(loadApplicantProfile(seed())).rejects.toThrow(
      'Sesi login tidak ditemukan. Silakan login kembali.',
    )
  })
})
