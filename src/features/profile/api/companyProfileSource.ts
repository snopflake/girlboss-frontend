import {
  getCompanyProfileMock,
  saveCompanyProfileMock,
} from '../mocks/companyProfileMockService'
import type { CompanyInfo, CompanyProfile } from '../types/companyProfile.types'
import { toNullableText } from './applicantProfileApi'
import {
  getCompanyProfile,
  updateCompanyProfile,
  type CompanyProfileRemote,
  type CompanyProfileUpdate,
} from './companyProfileApi'

/**
 * Sumber data profil perusahaan: menggabungkan backend (nama perusahaan &
 * industri) dengan mock lokal untuk bagian yang belum punya endpoint
 * (ukuran, kontak, deskripsi, branding, verifikasi, notifikasi, dll.).
 */

interface AccountSeed {
  userId: string
  fullName: string | null
  email: string | null
}

type CompanyProfileChanges = Partial<Pick<CompanyProfile, 'info' | 'social' | 'notifications'>>

/** Field yang disimpan di backend menimpa nilai dari mock lokal. */
export function mergeRemoteCompanyProfile(
  profile: CompanyProfile,
  remote: CompanyProfileRemote,
): CompanyProfile {
  return {
    ...profile,
    info: {
      ...profile.info,
      companyName: remote.companyName,
      industry: remote.industry ?? '',
    },
  }
}

/** Hanya field backend yang benar-benar berubah yang dikirim (PATCH parsial). */
export function buildCompanyRemoteUpdate(
  current: CompanyInfo,
  next: CompanyInfo,
): CompanyProfileUpdate {
  const update: CompanyProfileUpdate = {}

  const companyName = next.companyName.trim()
  // Backend mewajibkan nama perusahaan non-kosong; form sudah memvalidasinya.
  if (companyName && companyName !== current.companyName.trim()) {
    update.companyName = companyName
  }

  const industry = toNullableText(next.industry)
  if (industry !== toNullableText(current.industry)) {
    update.industry = industry
  }

  return update
}

export async function loadCompanyProfile(seed: AccountSeed): Promise<CompanyProfile> {
  const [remote, local] = await Promise.all([
    getCompanyProfile(),
    getCompanyProfileMock(seed),
  ])
  return mergeRemoteCompanyProfile(local, remote)
}

export async function saveCompanyProfile(input: {
  userId: string
  current: CompanyProfile
  changes: CompanyProfileChanges
}): Promise<CompanyProfile> {
  const { current, changes } = input
  let remote: CompanyProfileRemote = {
    fullName: '',
    companyName: current.info.companyName,
    industry: toNullableText(current.info.industry),
  }

  // Simpan ke backend lebih dulu; bila gagal, data lokal tidak ikut berubah.
  if (changes.info) {
    const update = buildCompanyRemoteUpdate(current.info, changes.info)
    if (Object.keys(update).length > 0) {
      remote = await updateCompanyProfile(update)
    }
  }

  const local = await saveCompanyProfileMock({ userId: input.userId, changes })
  return mergeRemoteCompanyProfile(local, remote)
}
