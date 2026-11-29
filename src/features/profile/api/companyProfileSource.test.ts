// @vitest-environment jsdom
// Integrasi profil perusahaan dengan backend (/api/company/profile).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authSessionStorageKey } from '../../auth/api/authApi'
import { companyProfileMock } from '../mocks/companyProfile.mock'
import {
  buildCompanyRemoteUpdate,
  loadCompanyProfile,
  saveCompanyProfile,
} from './companyProfileSource'

const remoteProfile = {
  fullName: 'Diana Pratiwi',
  companyName: 'PT Maju Bersama',
  industry: 'Fintech',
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
  return { userId: `company-${userCounter}`, fullName: 'Diana Pratiwi', email: 'hr@example.com' }
}

beforeEach(() => {
  window.sessionStorage.setItem(authSessionStorageKey, 'test-access-token')
})

afterEach(() => {
  window.sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('buildCompanyRemoteUpdate', () => {
  const base = { ...companyProfileMock.info, companyName: 'PT Maju', industry: 'Fintech' }

  it('only sends backend fields that changed and maps empty industry to null', () => {
    expect(
      buildCompanyRemoteUpdate(base, {
        ...base,
        companyName: '  PT Maju Bersama  ',
        industry: '',
        phone: '+62 21-0000-0000',
      }),
    ).toEqual({ companyName: 'PT Maju Bersama', industry: null })
  })

  it('returns an empty update when only local-only fields changed', () => {
    expect(buildCompanyRemoteUpdate(base, { ...base, culture: 'Fleksibel' })).toEqual({})
  })
})

describe('company profile backend integration', () => {
  it('loads the profile with the session token and prefers backend values', async () => {
    const fetchMock = mockFetch(() => envelope(remoteProfile))

    const profile = await loadCompanyProfile(seed())

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/company\/profile$/)
    expect(init?.method).toBe('GET')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-access-token')
    expect(profile.info).toMatchObject({
      companyName: 'PT Maju Bersama',
      industry: 'Fintech',
      email: 'hr@example.com',
    })
  })

  it('PATCHes only changed backend fields and keeps local-only fields', async () => {
    const account = seed()
    const fetchMock = mockFetch((_url, init) =>
      init.method === 'PATCH'
        ? envelope({ ...remoteProfile, industry: 'Teknologi & IT' })
        : envelope(remoteProfile),
    )
    const current = await loadCompanyProfile(account)

    const saved = await saveCompanyProfile({
      userId: account.userId,
      current,
      changes: { info: { ...current.info, industry: 'Teknologi & IT', culture: 'Kolaboratif' } },
    })

    const patchCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(String(patchCall?.[1]?.body))).toEqual({ industry: 'Teknologi & IT' })
    expect(saved.info.industry).toBe('Teknologi & IT')
    expect(saved.info.culture).toBe('Kolaboratif')
  })

  it('does not call the backend when only non-backend sections change', async () => {
    const account = seed()
    const fetchMock = mockFetch(() => envelope(remoteProfile))
    const current = await loadCompanyProfile(account)

    await saveCompanyProfile({
      userId: account.userId,
      current,
      changes: { notifications: { ...current.notifications, platformNews: true } },
    })

    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(false)
  })

  it('surfaces the backend error message and keeps local data unchanged', async () => {
    const account = seed()
    mockFetch((_url, init) =>
      init.method === 'PATCH'
        ? envelope('Input profil perusahaan tidak valid.', 400)
        : envelope(remoteProfile),
    )
    const current = await loadCompanyProfile(account)

    await expect(
      saveCompanyProfile({
        userId: account.userId,
        current,
        changes: { info: { ...current.info, companyName: 'PT Baru', culture: 'Berubah' } },
      }),
    ).rejects.toThrow('Input profil perusahaan tidak valid.')

    const reloaded = await loadCompanyProfile(account)
    expect(reloaded.info.culture).not.toBe('Berubah')
  })
})
