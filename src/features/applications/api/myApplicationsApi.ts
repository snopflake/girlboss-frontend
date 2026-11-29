import { z } from 'zod'
import {
  apiRequest,
  AuthApiError,
  getStoredAccessToken,
} from '../../auth/api/authApi'
import type {
  ApplicationStatus,
  MyApplication,
} from '../types/application.types'
import {
  backendStatuses,
  docxMime,
  formatFileSize,
  fromBackendStatus,
  pdfMime,
} from './companyApplicationsApi'

/**
 * Integrasi Lamaran Saya / riwayat lamaran pelamar dengan backend:
 *   GET /api/applications?page=&pageSize=
 *   GET /api/applications/:id
 *
 * Backend belum menyediakan pembatalan lamaran, tanggal tiap tahap seleksi,
 * waktu pembaruan terakhir, industri perusahaan, maupun rentang gaji.
 */

const myApplicationSchema = z
  .object({
    id: z.string().min(1),
    status: z.enum(backendStatuses),
    submittedAt: z.string(),
    coverLetter: z.string().nullable(),
    job: z
      .object({
        id: z.string().min(1),
        title: z.string(),
        employmentType: z.string().nullable(),
        location: z.string().nullable(),
        deadline: z.string().nullable(),
        companyName: z.string(),
      })
      .strict(),
    cvDocuments: z.array(
      z
        .object({
          id: z.string().min(1),
          fileSize: z.number().int().nonnegative(),
          mimeType: z.enum([pdfMime, docxMime]),
        })
        .strict(),
    ),
  })
  .strict()

const listEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: z
      .object({
        applications: z.array(myApplicationSchema),
        pagination: z
          .object({
            page: z.number().int().positive(),
            pageSize: z.number().int().positive(),
            total: z.number().int().nonnegative(),
            totalPages: z.number().int().nonnegative(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict()

const itemEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: myApplicationSchema,
  })
  .strict()

const submittedApplicationSchema = z
  .object({
    id: z.uuid(),
    jobId: z.uuid(),
    cvId: z.uuid(),
    coverLetter: z.string().nullable(),
    status: z.enum(backendStatuses),
    submittedAt: z.string(),
  })
  .strict()

const submitEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: submittedApplicationSchema,
  })
  .strict()

type MyApplicationRemote = z.infer<typeof myApplicationSchema>

const serviceName = 'layanan lamaran'
/** Batas maksimum pageSize dari backend. */
const pageSize = 100
/** Pengaman agar tidak terjadi loop tanpa akhir bila respons tidak wajar. */
const maxPages = 50

function accessToken(): string {
  const token = getStoredAccessToken()
  if (!token) {
    throw new AuthApiError('Sesi login tidak ditemukan. Silakan login kembali.', 401)
  }
  return token
}

function parse<T>(body: unknown, schema: z.ZodType<T>): T {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw new AuthApiError('Format respons lamaran tidak valid.')
  }
  return parsed.data
}

export function toMyApplication(remote: MyApplicationRemote): MyApplication {
  return {
    id: remote.id,
    jobId: remote.job.id,
    jobTitle: remote.job.title,
    companyName: remote.job.companyName,
    companyIndustry: '',
    location: remote.job.location ?? '',
    employmentType: remote.job.employmentType ?? '',
    salaryRange: null,
    status: fromBackendStatus[remote.status],
    submittedAt: remote.submittedAt,
    updatedAt: null,
    // Backend hanya mencatat waktu pengiriman, bukan waktu tiap tahap.
    stageDates: { submitted: remote.submittedAt },
    documents: remote.cvDocuments.map((document) => {
      const format = document.mimeType === pdfMime ? 'PDF' : 'DOCX'
      return {
        id: document.id,
        fileName: `CV Lamaran (${format})`,
        format,
        sizeLabel: formatFileSize(document.fileSize),
      }
    }),
    coverLetter: remote.coverLetter ?? '',
  }
}

/** Mengambil seluruh riwayat lamaran pelamar (semua halaman). */
export async function listAllMyApplications(): Promise<MyApplication[]> {
  const token = accessToken()
  const all: MyApplication[] = []

  for (let page = 1; page <= maxPages; page += 1) {
    const { body } = await apiRequest(
      `/api/applications?page=${page}&pageSize=${pageSize}`,
      { method: 'GET' },
      token,
      serviceName,
    )
    const { data } = parse(body, listEnvelopeSchema)
    all.push(...data.applications.map(toMyApplication))
    if (page >= data.pagination.totalPages || data.applications.length === 0) break
  }

  return all
}

/** Detail lamaran; null bila tidak ditemukan atau ID tidak valid. */
export async function getMyApplicationDetail(id: string): Promise<MyApplication | null> {
  try {
    const { body } = await apiRequest(
      `/api/applications/${encodeURIComponent(id)}`,
      { method: 'GET' },
      accessToken(),
      serviceName,
    )
    return toMyApplication(parse(body, itemEnvelopeSchema).data)
  } catch (error) {
    if (error instanceof AuthApiError && (error.status === 404 || error.status === 400)) {
      return null
    }
    throw error
  }
}

export async function getMyApplicationForJob(
  jobId: string,
): Promise<MyApplication | null> {
  const applications = await listAllMyApplications()
  return applications.find((application) => application.jobId === jobId) ?? null
}

export interface SubmittedApplication {
  id: string
  jobId: string
  cvId: string
  coverLetter: string | null
  status: ApplicationStatus
  submittedAt: string
}

export async function submitJobApplication(input: {
  jobId: string
  cvId: string
  coverLetter?: string
}): Promise<SubmittedApplication> {
  const coverLetter = input.coverLetter?.trim()
  const { body } = await apiRequest(
    '/api/applications',
    {
      method: 'POST',
      body: JSON.stringify({
        jobId: input.jobId,
        cvId: input.cvId,
        coverLetter: coverLetter || null,
      }),
    },
    accessToken(),
    serviceName,
  )
  const remote = parse(body, submitEnvelopeSchema).data
  return {
    ...remote,
    status: fromBackendStatus[remote.status],
  }
}
