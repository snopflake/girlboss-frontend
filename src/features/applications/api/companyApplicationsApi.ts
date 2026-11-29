import { z } from 'zod'
import {
  apiRequest,
  AuthApiError,
  getStoredAccessToken,
} from '../../auth/api/authApi'
import type { ApplicationStatus } from '../types/application.types'
import type { IncomingApplication } from '../types/incomingApplication.types'

/**
 * Integrasi Kelola Lamaran (perusahaan) dengan backend:
 *   GET   /api/company/applications?page=&pageSize=
 *   PATCH /api/company/applications/:id/status
 */

export const backendStatuses = ['TERKIRIM', 'DITINJAU', 'WAWANCARA', 'DITERIMA', 'DITOLAK'] as const
export type BackendStatus = (typeof backendStatuses)[number]

export const fromBackendStatus: Record<BackendStatus, ApplicationStatus> = {
  TERKIRIM: 'submitted',
  DITINJAU: 'reviewed',
  WAWANCARA: 'interview',
  DITERIMA: 'accepted',
  DITOLAK: 'rejected',
}

const toBackendStatus: Record<ApplicationStatus, BackendStatus> = {
  submitted: 'TERKIRIM',
  reviewed: 'DITINJAU',
  interview: 'WAWANCARA',
  accepted: 'DITERIMA',
  rejected: 'DITOLAK',
}

export const pdfMime = 'application/pdf'
export const docxMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const companyApplicationSchema = z
  .object({
    id: z.string().min(1),
    status: z.enum(backendStatuses),
    submittedAt: z.string(),
    coverLetter: z.string().nullable(),
    job: z.object({ id: z.string().min(1), title: z.string() }).strict(),
    applicant: z
      .object({ fullName: z.string(), headline: z.string().nullable() })
      .strict()
      .nullable(),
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
        applications: z.array(companyApplicationSchema),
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
    data: companyApplicationSchema,
  })
  .strict()

type CompanyApplicationRemote = z.infer<typeof companyApplicationSchema>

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

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

export function toIncomingApplication(remote: CompanyApplicationRemote): IncomingApplication {
  return {
    id: remote.id,
    applicantName: remote.applicant?.fullName || 'Pelamar',
    applicantEmail: null,
    applicantHeadline: remote.applicant?.headline ?? null,
    applicantLocation: null,
    jobId: remote.job.id,
    jobTitle: remote.job.title,
    appliedAt: remote.submittedAt,
    updatedAt: null,
    status: fromBackendStatus[remote.status],
    coverLetter: remote.coverLetter ?? '',
    documents: remote.cvDocuments.map((document) => {
      const format = document.mimeType === pdfMime ? 'PDF' : 'DOCX'
      return {
        id: document.id,
        // Backend tidak mengirim nama file ke perusahaan.
        fileName: `CV Pelamar (${format})`,
        format,
        sizeLabel: formatFileSize(document.fileSize),
      }
    }),
  }
}

/** Mengambil seluruh lamaran perusahaan (semua halaman). */
export async function listAllCompanyApplications(): Promise<IncomingApplication[]> {
  const token = accessToken()
  const all: IncomingApplication[] = []

  for (let page = 1; page <= maxPages; page += 1) {
    const { body } = await apiRequest(
      `/api/company/applications?page=${page}&pageSize=${pageSize}`,
      { method: 'GET' },
      token,
      serviceName,
    )
    const { data } = parse(body, listEnvelopeSchema)
    all.push(...data.applications.map(toIncomingApplication))
    if (page >= data.pagination.totalPages || data.applications.length === 0) break
  }

  return all
}

export async function updateCompanyApplicationStatus(input: {
  id: string
  status: ApplicationStatus
}): Promise<IncomingApplication> {
  const { body } = await apiRequest(
    `/api/company/applications/${encodeURIComponent(input.id)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status: toBackendStatus[input.status] }) },
    accessToken(),
    serviceName,
  )
  return toIncomingApplication(parse(body, itemEnvelopeSchema).data)
}
