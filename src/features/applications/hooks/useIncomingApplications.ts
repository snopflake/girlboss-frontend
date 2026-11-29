import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../app/providers/useAuth'
import { AuthApiError } from '../../auth/api/authApi'
import {
  listAllCompanyApplications,
  updateCompanyApplicationStatus,
} from '../api/companyApplicationsApi'

const incomingApplicationsKey = (userId: string | undefined) =>
  ['applications', 'incoming', userId] as const

export function useIncomingApplications() {
  const { user } = useAuth()

  return useQuery({
    queryKey: incomingApplicationsKey(user?.id),
    queryFn: listAllCompanyApplications,
    // Jangan ulangi permintaan untuk error yang tidak akan berubah (sesi/akses/data).
    retry: (failureCount, error) =>
      !(error instanceof AuthApiError && error.status && error.status < 500) &&
      failureCount < 1,
  })
}

export function useUpdateIncomingApplicationStatus() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateCompanyApplicationStatus,
    // Muat ulang juga saat gagal (mis. 409 karena status sudah berubah) agar
    // tampilan selalu sesuai data terbaru di server.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: incomingApplicationsKey(user?.id) }),
  })
}
