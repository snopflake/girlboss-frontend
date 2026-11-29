import { z } from 'zod'
import {
  apiRequest,
  AuthApiError,
  getStoredAccessToken,
} from '../../auth/api/authApi'

/**
 * Integrasi profil pelamar dengan backend:
 *   GET   /api/applicant/profile
 *   PATCH /api/applicant/profile
 *
 * Backend saat ini hanya menyimpan headline, phoneNumber, dan
 * professionalSummary (nilai string non-kosong atau null). fullName hanya
 * dapat dibaca. Field profil lain masih dikelola mock lokal.
 */

const applicantProfileSchema = z
  .object({
    fullName: z.string(),
    headline: z.string().nullable(),
    phoneNumber: z.string().nullable(),
    professionalSummary: z.string().nullable(),
  })
  .strict()

const applicantProfileEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: applicantProfileSchema,
  })
  .strict()

export type ApplicantProfileRemote = z.infer<typeof applicantProfileSchema>

export interface ApplicantProfileUpdate {
  headline?: string | null
  phoneNumber?: string | null
  professionalSummary?: string | null
}

const serviceName = 'layanan profil'

function accessToken(): string {
  const token = getStoredAccessToken()
  if (!token) {
    throw new AuthApiError('Sesi login tidak ditemukan. Silakan login kembali.', 401)
  }
  return token
}

function parseResponse(body: unknown): ApplicantProfileRemote {
  const parsed = applicantProfileEnvelopeSchema.safeParse(body)
  if (!parsed.success) {
    throw new AuthApiError('Format respons profil tidak valid.')
  }
  return parsed.data.data
}

export async function getApplicantProfile(): Promise<ApplicantProfileRemote> {
  const { body } = await apiRequest(
    '/api/applicant/profile',
    { method: 'GET' },
    accessToken(),
    serviceName,
  )
  return parseResponse(body)
}

export async function updateApplicantProfile(
  changes: ApplicantProfileUpdate,
): Promise<ApplicantProfileRemote> {
  const { body } = await apiRequest(
    '/api/applicant/profile',
    { method: 'PATCH', body: JSON.stringify(changes) },
    accessToken(),
    serviceName,
  )
  return parseResponse(body)
}

/** Backend menolak string kosong; kosong berarti menghapus nilai (null). */
export function toNullableText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}
