export type EventCategory = 'workshop' | 'webinar' | 'career-fair' | 'networking'

export type EventCategoryFilter = EventCategory | 'all'

export interface EventSpeaker {
  name: string
  role: string
}

export interface CareerEvent {
  id: string
  title: string
  summary: string
  description: string
  /** 'other' untuk kategori bebas dari backend yang tidak dikenali. */
  category: EventCategory | 'other'
  /** Label kategori asli dari backend (dipakai bila category = 'other'). */
  categoryLabel?: string
  /** Event yang diselenggarakan langsung oleh tim GirlBoss. */
  isGirlBossEvent: boolean
  /** ISO datetime mulai & selesai (backend belum mengirim waktu selesai → null). */
  startsAt: string
  endsAt: string | null
  location: string
  organizer: string
  /** URL sampul dari data; kosong → tampilkan placeholder. */
  coverImageUrl: string | null
  /** Null bila backend belum menyediakan kuota/jumlah pendaftar. */
  capacity: number | null
  registeredCount: number | null
  /** Null bila informasi biaya belum tersedia. */
  isFree: boolean | null
  agenda: string[]
  speakers: EventSpeaker[]
  preparations: string[]
  benefits: string[]
  importantNotes: string[]
}

/** Status partisipasi pengguna saat ini pada sebuah event (mock lokal). */
export interface EventParticipation {
  isRegistered: boolean
  isSaved: boolean
}

export interface CareerEventWithParticipation extends CareerEvent {
  participation: EventParticipation
}
