// @vitest-environment jsdom
// Integrasi Lamaran Saya / riwayat lamaran pelamar dengan backend (/api/applications).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authSessionStorageKey } from '../../auth/api/authApi'
import { canCancelApplication } from '../utils/applicationStatus'
import {
  getMyApplicationDetail,
  getMyApplicationForJob,
  listAllMyApplications,
  submitJobApplication,
} from './myApplicationsApi'

const applicationId = '00000000-0000-4000-8000-000000000042'
const jobId = '10000000-0000-4000-8000-000000000042'
const cvId = '20000000-0000-4000-8000-000000000042'

function remoteApplication(index: number, status = 'TERKIRIM') {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    status,
    submittedAt: '2026-11-18T02:12:00.000Z',
    coverLetter: index % 2 === 0 ? null : 'Saya tertarik dengan posisi ini.',
    job: {
      id: 'job-1',
      title: 'Content Writer',
      employmentType: index % 2 === 0 ? null : 'Full-time',
      location: 'Jakarta Selatan',
      deadline: null,
      companyName: 'Media Digital',
    },
    cvDocuments: [
      {
        id: `cv-${index}`,
        fileSize: 300_000,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
    ],
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function listResponse(applications: unknown[], page: number, total: number) {
  return jsonResponse({
    success: true,
    message: 'ok',
    data: {
      applications,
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

beforeEach(() => {
  window.sessionStorage.setItem(authSessionStorageKey, 'test-access-token')
})

afterEach(() => {
  window.sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('my applications API', () => {
  it('loads every page with the session token and maps backend data', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => remoteApplication(index + 1))
    const secondPage = [remoteApplication(101, 'DITERIMA')]
    const fetchMock = mockFetch((url) =>
      url.includes('page=2') ? listResponse(secondPage, 2, 101) : listResponse(firstPage, 1, 101),
    )

    const applications = await listAllMyApplications()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/applications\?page=1&pageSize=100$/)
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-access-token')
    expect(applications).toHaveLength(101)
    expect(applications[0]).toMatchObject({
      jobTitle: 'Content Writer',
      companyName: 'Media Digital',
      location: 'Jakarta Selatan',
      employmentType: 'Full-time',
      status: 'submitted',
      updatedAt: null,
      stageDates: { submitted: '2026-11-18T02:12:00.000Z' },
      coverLetter: 'Saya tertarik dengan posisi ini.',
    })
    expect(applications[0].documents[0]).toMatchObject({ format: 'DOCX', sizeLabel: '293 KB' })
    expect(applications[1]).toMatchObject({ employmentType: '', coverLetter: '' })
    expect(applications[100].status).toBe('accepted')
  })

  it('loads a single application detail', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse({ success: true, message: 'ok', data: remoteApplication(42, 'WAWANCARA') }),
    )

    const application = await getMyApplicationDetail(applicationId)

    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /\/api\/applications\/00000000-0000-4000-8000-000000000042$/,
    )
    expect(application?.status).toBe('interview')
  })

  it('finds an existing application by job id', async () => {
    mockFetch(() => listResponse([remoteApplication(42)], 1, 1))

    const application = await getMyApplicationForJob('job-1')

    expect(application?.id).toBe(applicationId)
  })

  it('submits an application with the session token and existing backend contract', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse(
        {
          success: true,
          message: 'Lamaran berhasil dikirim.',
          data: {
            id: applicationId,
            jobId,
            cvId,
            coverLetter: 'Saya cocok untuk posisi ini.',
            status: 'TERKIRIM',
            submittedAt: '2026-11-29T15:00:00.000Z',
          },
        },
        201,
      ),
    )

    const application = await submitJobApplication({
      jobId,
      cvId,
      coverLetter: '  Saya cocok untuk posisi ini.  ',
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/applications$/)
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Authorization')).toBe(
      'Bearer test-access-token',
    )
    expect(JSON.parse(String(init?.body))).toEqual({
      jobId,
      cvId,
      coverLetter: 'Saya cocok untuk posisi ini.',
    })
    expect(application).toMatchObject({
      id: applicationId,
      status: 'submitted',
    })
  })

  it('shows the backend duplicate-application message', async () => {
    mockFetch(() =>
      jsonResponse(
        {
          success: false,
          message: 'Lamaran untuk lowongan ini sudah pernah dikirim.',
          errors: null,
        },
        409,
      ),
    )

    await expect(submitJobApplication({ jobId, cvId })).rejects.toThrow(
      'Lamaran untuk lowongan ini sudah pernah dikirim.',
    )
  })

  it.each([404, 400])('returns null when the backend answers %i', async (status) => {
    mockFetch(() =>
      jsonResponse({ success: false, message: 'Lamaran tidak ditemukan.', errors: null }, status),
    )

    await expect(getMyApplicationDetail('tidak-ada')).resolves.toBeNull()
  })

  it('propagates other backend errors', async () => {
    mockFetch(() =>
      jsonResponse({ success: false, message: 'Layanan sedang gangguan.', errors: null }, 503),
    )

    await expect(listAllMyApplications()).rejects.toThrow('Layanan sedang gangguan.')
  })

  it('hides cancellation because the backend has no cancel endpoint yet', () => {
    expect(canCancelApplication('submitted')).toBe(false)
    expect(canCancelApplication('reviewed')).toBe(false)
  })
})
