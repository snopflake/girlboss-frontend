import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../app/providers/useAuth'
import { AuthApiError } from '../../auth/api/authApi'
import {
  loadApplicantProfile,
  saveApplicantProfile,
} from '../api/applicantProfileSource'
import type { ApplicantProfile } from '../types/applicantProfile.types'

const profileKey = (userId: string | undefined) => ['profile', 'applicant', userId] as const

export function useApplicantProfile() {
  const { user } = useAuth()

  return useQuery({
    queryKey: profileKey(user?.id),
    queryFn: () =>
      loadApplicantProfile({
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

export function useSaveApplicantProfile() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (changes: Partial<ApplicantProfile>) => {
      const current = queryClient.getQueryData<ApplicantProfile>(profileKey(user?.id))
      if (!current) {
        throw new Error('Profil belum dimuat. Muat ulang halaman lalu coba lagi.')
      }
      return saveApplicantProfile({ userId: user?.id ?? '', current, changes })
    },
    onSuccess: (profile) => queryClient.setQueryData(profileKey(user?.id), profile),
  })
}
