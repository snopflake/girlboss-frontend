import {
  getApplicantProfileMock,
  saveApplicantProfileMock,
} from '../mocks/applicantProfileMockService'
import type { ApplicantProfile } from '../types/applicantProfile.types'
import {
  getApplicantProfile,
  toNullableText,
  updateApplicantProfile,
  type ApplicantProfileRemote,
  type ApplicantProfileUpdate,
} from './applicantProfileApi'

/**
 * Sumber data profil pelamar: menggabungkan backend (nama, headline, telepon,
 * ringkasan) dengan mock lokal untuk bagian yang belum punya endpoint
 * (tanggal lahir, gender, kewarganegaraan, alamat, pengalaman, pendidikan,
 * keahlian, portofolio, preferensi).
 */

interface AccountSeed {
  userId: string
  fullName: string | null
  email: string | null
}

/** Field profil yang disimpan di backend menimpa nilai dari mock lokal. */
export function mergeRemoteProfile(
  profile: ApplicantProfile,
  remote: ApplicantProfileRemote,
): ApplicantProfile {
  return {
    ...profile,
    personal: {
      ...profile.personal,
      fullName: remote.fullName,
      headline: remote.headline ?? '',
      phone: remote.phoneNumber ?? '',
      summary: remote.professionalSummary ?? '',
    },
  }
}

/** Hanya field backend yang benar-benar berubah yang dikirim (PATCH parsial). */
export function buildRemoteUpdate(
  current: ApplicantProfile['personal'],
  next: ApplicantProfile['personal'],
): ApplicantProfileUpdate {
  const update: ApplicantProfileUpdate = {}
  const pairs = [
    ['headline', current.headline, next.headline],
    ['phoneNumber', current.phone, next.phone],
    ['professionalSummary', current.summary, next.summary],
  ] as const

  for (const [key, before, after] of pairs) {
    const value = toNullableText(after)
    if (value !== toNullableText(before)) update[key] = value
  }
  return update
}

export async function loadApplicantProfile(seed: AccountSeed): Promise<ApplicantProfile> {
  const [remote, local] = await Promise.all([
    getApplicantProfile(),
    getApplicantProfileMock(seed),
  ])
  return mergeRemoteProfile(local, remote)
}

export async function saveApplicantProfile(input: {
  userId: string
  current: ApplicantProfile
  changes: Partial<ApplicantProfile>
}): Promise<ApplicantProfile> {
  const { current, changes } = input
  let remote: ApplicantProfileRemote = {
    fullName: current.personal.fullName,
    headline: toNullableText(current.personal.headline),
    phoneNumber: toNullableText(current.personal.phone),
    professionalSummary: toNullableText(current.personal.summary),
  }

  // Simpan ke backend lebih dulu; bila gagal, data lokal tidak ikut berubah.
  if (changes.personal) {
    const update = buildRemoteUpdate(current.personal, changes.personal)
    if (Object.keys(update).length > 0) {
      remote = await updateApplicantProfile(update)
    }
  }

  const local = await saveApplicantProfileMock({ userId: input.userId, changes })
  return mergeRemoteProfile(local, remote)
}
