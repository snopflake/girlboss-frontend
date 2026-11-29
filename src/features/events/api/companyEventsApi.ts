import { z } from 'zod'
import {
  apiRequest,
  AuthApiError,
  getStoredAccessToken,
} from '../../auth/api/authApi'

/**
 * Event milik perusahaan:
 *   GET    /api/company/events?page=&pageSize=
 *   POST   /api/company/events
 *   PATCH  /api/company/events/:id
 *   PATCH  /api/company/events/:id/status
 *   DELETE /api/company/events/:id
 *
 * Membutuhkan migration backend `20261129000000_events_company_ownership.sql`
 * (kolom events.company_id). Sebelum migration dijalankan, backend membalas 503.
 */

export const companyEventStatuses = ['DRAFT', 'PUBLISHED'] as const
export type CompanyEventStatus = (typeof companyEventStatuses)[number]

const companyEventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    category: z.string().nullable(),
    eventType: z.string().nullable(),
    startDateTime: z.string(),
    status: z.enum(companyEventStatuses),
  })
  .strict()

export type CompanyEvent = z.infer<typeof companyEventSchema>

export interface CompanyEventInput {
  title: string
  category: string | null
  eventType: string | null
  /** ISO 8601 dengan offset zona waktu. */
  startDateTime: string
}

const listEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: z
      .object({
        events: z.array(companyEventSchema),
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
  .object({ success: z.literal(true), message: z.string(), data: companyEventSchema })
  .strict()

const deleteEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: z.object({ id: z.string() }).strict(),
  })
  .strict()

const serviceName = 'layanan event perusahaan'
const pageSize = 100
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
    throw new AuthApiError('Format respons event perusahaan tidak valid.')
  }
  return parsed.data
}

/** Mengambil seluruh event milik perusahaan (semua halaman). */
export async function listAllCompanyEvents(): Promise<CompanyEvent[]> {
  const token = accessToken()
  const all: CompanyEvent[] = []

  for (let page = 1; page <= maxPages; page += 1) {
    const { body } = await apiRequest(
      `/api/company/events?page=${page}&pageSize=${pageSize}`,
      { method: 'GET' },
      token,
      serviceName,
    )
    const { data } = parse(body, listEnvelopeSchema)
    all.push(...data.events)
    if (page >= data.pagination.totalPages || data.events.length === 0) break
  }

  return all
}

export async function createCompanyEvent(input: CompanyEventInput): Promise<CompanyEvent> {
  const { body } = await apiRequest(
    '/api/company/events',
    { method: 'POST', body: JSON.stringify(input) },
    accessToken(),
    serviceName,
  )
  return parse(body, itemEnvelopeSchema).data
}

export async function updateCompanyEvent(input: {
  id: string
  changes: Partial<CompanyEventInput>
}): Promise<CompanyEvent> {
  const { body } = await apiRequest(
    `/api/company/events/${encodeURIComponent(input.id)}`,
    { method: 'PATCH', body: JSON.stringify(input.changes) },
    accessToken(),
    serviceName,
  )
  return parse(body, itemEnvelopeSchema).data
}

export async function updateCompanyEventStatus(input: {
  id: string
  status: CompanyEventStatus
}): Promise<CompanyEvent> {
  const { body } = await apiRequest(
    `/api/company/events/${encodeURIComponent(input.id)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status: input.status }) },
    accessToken(),
    serviceName,
  )
  return parse(body, itemEnvelopeSchema).data
}

export async function deleteCompanyEvent(id: string): Promise<void> {
  const { body } = await apiRequest(
    `/api/company/events/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    accessToken(),
    serviceName,
  )
  parse(body, deleteEnvelopeSchema)
}

/** Pesan ramah untuk error umum dari endpoint event perusahaan. */
export function companyEventErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError && error.status === 503) {
    return 'Fitur event perusahaan belum aktif di database. Minta tim menjalankan migration events_company_ownership di Supabase.'
  }
  return error instanceof Error && error.message
    ? error.message
    : 'Permintaan event tidak dapat diproses. Coba lagi.'
}

/** "2026-12-15T14:00" (input datetime-local, waktu perangkat) → ISO dengan offset. */
export function localDateTimeToIso(value: string): string {
  const date = new Date(value)
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const pad = (n: number) => String(Math.abs(n)).padStart(2, '0')
  return `${value.length === 16 ? `${value}:00` : value}${sign}${pad(Math.trunc(offsetMinutes / 60))}:${pad(offsetMinutes % 60)}`
}

/** ISO dari backend → nilai input datetime-local (waktu perangkat). */
export function isoToLocalDateTime(value: string): string {
  const date = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
