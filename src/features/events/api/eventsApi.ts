import { z } from 'zod'
import { apiRequest, AuthApiError } from '../../auth/api/authApi'
import type { CareerEventWithParticipation, EventCategory } from '../types/event.types'

/**
 * Integrasi Event & Workshop dengan backend (publik, tanpa login):
 *   GET /api/events?page=&pageSize=
 *   GET /api/events/:id
 *
 * Backend hanya mengirim id, title, category, eventType, startDateTime, dan
 * status PUBLISHED. Data lain (deskripsi, lokasi, waktu selesai, kuota, agenda,
 * pembicara, pendaftaran) belum tersedia sehingga dikosongkan.
 */

const eventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    category: z.string().nullable(),
    eventType: z.string().nullable(),
    startDateTime: z.string(),
    status: z.literal('PUBLISHED'),
  })
  .strict()

const listEnvelopeSchema = z
  .object({
    success: z.literal(true),
    message: z.string(),
    data: z
      .object({
        events: z.array(eventSchema),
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
    data: eventSchema,
  })
  .strict()

type EventRemote = z.infer<typeof eventSchema>

const serviceName = 'layanan event'
/** Batas maksimum pageSize dari backend. */
const pageSize = 100
/** Pengaman agar tidak terjadi loop tanpa akhir bila respons tidak wajar. */
const maxPages = 50

/** Kata kunci (dinormalisasi) untuk memetakan kategori bebas dari backend. */
const categoryKeywords: [EventCategory, string[]][] = [
  ['workshop', ['workshop', 'pelatihan', 'lokakarya', 'training', 'bootcamp']],
  ['webinar', ['webinar', 'seminar', 'talkshow']],
  ['career-fair', ['careerfair', 'jobfair', 'bursakerja', 'pameran']],
  ['networking', ['networking', 'meetup', 'komunitas', 'gathering']],
]

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function matchCategory(value: string | null): EventCategory | null {
  if (!value) return null
  const key = normalize(value)
  for (const [category, keywords] of categoryKeywords) {
    if (keywords.some((keyword) => key.includes(keyword))) return category
  }
  return null
}

function parse<T>(body: unknown, schema: z.ZodType<T>): T {
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw new AuthApiError('Format respons event tidak valid.')
  }
  return parsed.data
}

export function toCareerEvent(remote: EventRemote): CareerEventWithParticipation {
  const fromCategory = matchCategory(remote.category)
  const fromType = fromCategory ? null : matchCategory(remote.eventType)
  const category = fromCategory ?? fromType ?? 'other'

  return {
    id: remote.id,
    title: remote.title,
    summary: '',
    description: '',
    category,
    categoryLabel: remote.category?.trim() || remote.eventType?.trim() || undefined,
    isGirlBossEvent: false,
    startsAt: remote.startDateTime,
    endsAt: null,
    // eventType yang tidak dipakai sebagai kategori (mis. "Online") ditampilkan sebagai lokasi/format.
    location: fromType ? '' : remote.eventType?.trim() ?? '',
    organizer: '',
    coverImageUrl: null,
    capacity: null,
    registeredCount: null,
    isFree: null,
    agenda: [],
    speakers: [],
    preparations: [],
    benefits: [],
    importantNotes: [],
    // Backend belum menyediakan pendaftaran/simpan event.
    participation: { isRegistered: false, isSaved: false },
  }
}

/** Mengambil seluruh event yang dipublikasikan (semua halaman), urut waktu mulai. */
export async function listAllEvents(): Promise<CareerEventWithParticipation[]> {
  const all: CareerEventWithParticipation[] = []

  for (let page = 1; page <= maxPages; page += 1) {
    const { body } = await apiRequest(
      `/api/events?page=${page}&pageSize=${pageSize}`,
      { method: 'GET' },
      undefined,
      serviceName,
    )
    const { data } = parse(body, listEnvelopeSchema)
    all.push(...data.events.map(toCareerEvent))
    if (page >= data.pagination.totalPages || data.events.length === 0) break
  }

  return all
}

/** Detail event; null bila tidak ditemukan, belum dipublikasikan, atau ID tidak valid. */
export async function getEventDetail(id: string): Promise<CareerEventWithParticipation | null> {
  try {
    const { body } = await apiRequest(
      `/api/events/${encodeURIComponent(id)}`,
      { method: 'GET' },
      undefined,
      serviceName,
    )
    return toCareerEvent(parse(body, itemEnvelopeSchema).data)
  } catch (error) {
    if (error instanceof AuthApiError && (error.status === 404 || error.status === 400)) {
      return null
    }
    throw error
  }
}
