import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../app/providers/useAuth'
import { AuthApiError } from '../../auth/api/authApi'
import { loadCompanyProfile, saveCompanyProfile } from '../api/companyProfileSource'
import type { CompanyProfile } from '../types/companyProfile.types'

const companyProfileKey = (userId: string | undefined) =>
  ['profile', 'company', userId] as const

type CompanyProfileChanges = Partial<Pick<CompanyProfile, 'info' | 'social' | 'notifications'>>

export function useCompanyProfile() {
  const { user } = useAuth()

  return useQuery({
    queryKey: companyProfileKey(user?.id),
    queryFn: () =>
      loadCompanyProfile({
        userId: user?.id ?? '',
        fullName: user?.fullName ?? null,
        email: user?.email ?? null,
      }),
    enabled: Boolean(user?.id),
    // Jangan ulangi permintaan untuk error yang tidak akan berubah (sesi/akses/data).
    retry: (failureCount, error) =>
      !(error instanceof AuthApiError && error.status && error.status < 500) &&
      failureCount < 1,
  })
}

export function useSaveCompanyProfile() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (changes: CompanyProfileChanges) => {
      const current = queryClient.getQueryData<CompanyProfile>(companyProfileKey(user?.id))
      if (!current) {
        throw new Error('Profil perusahaan belum dimuat. Muat ulang halaman lalu coba lagi.')
      }
      return saveCompanyProfile({ userId: user?.id ?? '', current, changes })
    },
    onSuccess: (profile) => queryClient.setQueryData(companyProfileKey(user?.id), profile),
  })
}
