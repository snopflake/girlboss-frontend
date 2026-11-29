import { z } from 'zod'
import {
  apiRequest,
  AuthApiError,
  getStoredAccessToken,
} from '../../auth/api/authApi'

/**
 * Integrasi profil perusahaan dengan backend:
 *   GET   /api/company/profile
 *   PATCH /api/company/profile
 *
 * Backend saat ini hanya menyimpan companyName (string non-kosong) dan
 * industry (string non-kosong atau null). Field profil lain masih dikelola
 * mock lokal.
 */

const companyProfileSchema = z
  .object({
    fullName: z.string(),
    companyName: z.string(),
    industry: z.string().nullable(),
  })
  .strict()

const companyProfileEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: companyProfileSchema,
  })
  .strict()

export type CompanyProfileRemote = z.infer<typeof companyProfileSchema>

export interface CompanyProfileUpdate {
  companyName?: string
  industry?: string | null
}

const serviceName = 'layanan profil perusahaan'

function accessToken(): string {
  const token = getStoredAccessToken()
  if (!token) {
    throw new AuthApiError('Sesi login tidak ditemukan. Silakan login kembali.', 401)
  }
  return token
}

function parseResponse(body: unknown): CompanyProfileRemote {
  const parsed = companyProfileEnvelopeSchema.safeParse(body)
  if (!parsed.success) {
    throw new AuthApiError('Format respons profil perusahaan tidak valid.')
  }
  return parsed.data.data
}

export async function getCompanyProfile(): Promise<CompanyProfileRemote> {
  const { body } = await apiRequest(
    '/api/company/profile',
    { method: 'GET' },
    accessToken(),
    serviceName,
  )
  return parseResponse(body)
}

export async function updateCompanyProfile(
  changes: CompanyProfileUpdate,
): Promise<CompanyProfileRemote> {
  const { body } = await apiRequest(
    '/api/company/profile',
    { method: 'PATCH', body: JSON.stringify(changes) },
    accessToken(),
    serviceName,
  )
  return parseResponse(body)
}
