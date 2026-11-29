// @vitest-environment jsdom
// Integrasi Kelola Lamaran perusahaan dengan backend (/api/company/applications).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authSessionStorageKey } from '../../auth/api/authApi'
import { companyStatusOptions } from '../utils/applicationStatus'
import {
  listAllCompanyApplications,
  updateCompanyApplicationStatus,
} from './companyApplicationsApi'

function remoteApplication(index: number, status = 'TERKIRIM') {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    status,
    submittedAt: '2026-11-20T03:00:00.000Z',
    coverLetter: index % 2 === 0 ? null : 'Saya tertarik dengan posisi ini.',
    job: { id: 'job-1', title: 'Frontend Developer' },
    applicant: { fullName: `Pelamar ${index}`, headline: 'React Developer' },
    cvDocuments: [{ id: `cv-${index}`, fileSize: 2_621_440, mimeType: 'application/pdf' }],
  }
}

function listResponse(applications: unknown[], page: number, total: number) {
  return new Response(
    JSON.stringify({
      success: true,
      message: 'ok',
      data: {
        applications,
        pagination: { page, pageSize: 100, total, totalPages: Math.ceil(total / 100) },
      },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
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

describe('company applications API', () => {
  it('loads every page with the session token and maps backend data', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => remoteApplication(index + 1))
    const secondPage = [remoteApplication(101, 'WAWANCARA')]
    const fetchMock = mockFetch((url) =>
      url.includes('page=2') ? listResponse(secondPage, 2, 101) : listResponse(firstPage, 1, 101),
    )

    const applications = await listAllCompanyApplications()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/company\/applications\?page=1&pageSize=100$/)
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-access-token')
    expect(applications).toHaveLength(101)
    expect(applications[0]).toMatchObject({
      applicantName: 'Pelamar 1',
      applicantHeadline: 'React Developer',
      applicantEmail: null,
      jobTitle: 'Frontend Developer',
      status: 'submitted',
      coverLetter: 'Saya tertarik dengan posisi ini.',
      updatedAt: null,
    })
    expect(applications[0].documents[0]).toMatchObject({ format: 'PDF', sizeLabel: '2,5 MB' })
    expect(applications[1].coverLetter).toBe('')
    expect(applications[100].status).toBe('interview')
  })

  it('sends the backend status value when updating a status', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse(
        { success: true, message: 'ok', data: remoteApplication(7, 'DITINJAU') },
        200,
      ),
    )

    const updated = await updateCompanyApplicationStatus({
      id: '00000000-0000-4000-8000-000000000007',
      status: 'reviewed',
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(
      /\/api\/company\/applications\/00000000-0000-4000-8000-000000000007\/status$/,
    )
    expect(init?.method).toBe('PATCH')
    expect(JSON.parse(String(init?.body))).toEqual({ status: 'DITINJAU' })
    expect(updated.status).toBe('reviewed')
  })

  it('surfaces the backend message for an invalid status transition', async () => {
    mockFetch(() =>
      jsonResponse(
        { success: false, message: 'Transisi status lamaran tidak valid.', errors: null },
        409,
      ),
    )

    await expect(
      updateCompanyApplicationStatus({ id: 'abc', status: 'accepted' }),
    ).rejects.toThrow('Transisi status lamaran tidak valid.')
  })
})

describe('companyStatusOptions', () => {
  it('only offers the transitions allowed by the backend', () => {
    expect(companyStatusOptions('submitted')).toEqual(['submitted', 'reviewed', 'rejected'])
    expect(companyStatusOptions('reviewed')).toEqual([
      'reviewed',
      'interview',
      'accepted',
      'rejected',
    ])
    expect(companyStatusOptions('interview')).toEqual(['interview', 'accepted', 'rejected'])
    expect(companyStatusOptions('accepted')).toEqual(['accepted'])
    expect(companyStatusOptions('rejected')).toEqual(['rejected'])
  })
})
