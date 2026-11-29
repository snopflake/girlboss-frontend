import { z } from 'zod'
import {
  apiRequest,
  AuthApiError,
  getStoredAccessToken,
} from '../../auth/api/authApi'

/**
 * Pendaftaran event:
 *   POST   /api/events/:id/registrations              (pelamar)
 *   DELETE /api/events/:id/registrations              (pelamar)
 *   GET    /api/applicant/event-registrations         (pelamar)
 *   GET    /api/company/events/:id/registrations      (perusahaan pemilik event)
 *
 * Membutuhkan migration backend `20261129001000_event_registrations.sql`.
 */

const registrationSchema = z
  .object({ eventId: z.string().min(1), registeredAt: z.string() })
  .strict()

const registrantSchema = z
  .object({
    id: z.string().min(1),
    fullName: z.string(),
    headline: z.string().nullable(),
    registeredAt: z.string(),
  })
  .strict()

export type EventRegistrant = z.infer<typeof registrantSchema>

const envelope = <T extends z.ZodType>(data: T) =>
  z.object({ success: z.literal(true), message: z.string(), data }).strict()

const serviceName = 'layanan pendaftaran event'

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
    throw new AuthApiError('Format respons pendaftaran event tidak valid.')
  }
  return parsed.data
}

export async function registerForEvent(eventId: string): Promise<void> {
  const { body } = await apiRequest(
    `/api/events/${encodeURIComponent(eventId)}/registrations`,
    { method: 'POST' },
    accessToken(),
    serviceName,
  )
  parse(body, envelope(registrationSchema))
}

export async function cancelEventRegistration(eventId: string): Promise<void> {
  const { body } = await apiRequest(
    `/api/events/${encodeURIComponent(eventId)}/registrations`,
    { method: 'DELETE' },
    accessToken(),
    serviceName,
  )
  parse(body, envelope(z.object({ eventId: z.string() }).strict()))
}

/** ID event yang sudah didaftari pelamar yang sedang login. */
export async function listMyEventRegistrationIds(): Promise<Set<string>> {
  const { body } = await apiRequest(
    '/api/applicant/event-registrations',
    { method: 'GET' },
    accessToken(),
    serviceName,
  )
  const { data } = parse(
    body,
    envelope(z.object({ registrations: z.array(registrationSchema) }).strict()),
  )
  return new Set(data.registrations.map((registration) => registration.eventId))
}

export async function listEventRegistrants(eventId: string): Promise<EventRegistrant[]> {
  const { body } = await apiRequest(
    `/api/company/events/${encodeURIComponent(eventId)}/registrations`,
    { method: 'GET' },
    accessToken(),
    serviceName,
  )
  const { data } = parse(
    body,
    envelope(z.object({ registrants: z.array(registrantSchema), total: z.number() }).strict()),
  )
  return data.registrants
}

/** Pesan ramah untuk error pendaftaran event. */
export function eventRegistrationErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError && error.status === 503) {
    return 'Pendaftaran event belum aktif di database. Minta tim menjalankan migration event_registrations di Supabase.'
  }
  return error instanceof Error && error.message
    ? error.message
    : 'Pendaftaran event tidak dapat diproses. Coba lagi.'
}
