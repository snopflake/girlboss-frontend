import type { ApplicationDocument, ApplicationStatus } from './application.types'

/** Lamaran yang diterima perusahaan, dilihat dari sisi company. */
export interface IncomingApplication {
  id: string
  applicantName: string
  /** Backend belum mengirim email pelamar ke perusahaan → null. */
  applicantEmail: string | null
  /** Headline profil pelamar dari backend (opsional). */
  applicantHeadline?: string | null
  /** Backend belum mengirim lokasi pelamar → null. */
  applicantLocation: string | null
  jobId: string
  jobTitle: string
  appliedAt: string
  /** Backend belum mengirim waktu pembaruan terakhir → null. */
  updatedAt: string | null
  status: ApplicationStatus
  coverLetter: string
  documents: ApplicationDocument[]
}

export type IncomingStatusFilter = ApplicationStatus | 'all'
