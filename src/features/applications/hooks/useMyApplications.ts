import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../app/providers/useAuth'
import { AuthApiError } from '../../auth/api/authApi'
import { getMyApplicationDetail, listAllMyApplications } from '../api/myApplicationsApi'
import { cancelMyApplicationMock } from '../mocks/myApplicationsMockService'

const myApplicationsKey = (userId: string | undefined) =>
  ['applications', 'mine', userId] as const

// Jangan ulangi permintaan untuk error yang tidak akan berubah (sesi/akses/data).
function retryTransient(failureCount: number, error: Error) {
  return (
    !(error instanceof AuthApiError && error.status && error.status < 500) && failureCount < 1
  )
}

export function useMyApplications() {
  const { user } = useAuth()

  return useQuery({
    queryKey: myApplicationsKey(user?.id),
    queryFn: listAllMyApplications,
    retry: retryTransient,
  })
}

export function useMyApplication(id: string | undefined) {
  const { user } = useAuth()

  return useQuery({
    queryKey: [...myApplicationsKey(user?.id), id],
    queryFn: () => getMyApplicationDetail(id ?? ''),
    enabled: Boolean(id),
    retry: retryTransient,
  })
}

/**
 * Backend belum menyediakan pembatalan lamaran; tombol "Batalkan" disembunyikan
 * lewat `applicationCancellationAvailable`. Hook tetap ada agar halaman yang
 * memakainya tidak berubah, dan dapat diarahkan ke API saat endpoint tersedia.
 */
export function useCancelMyApplication() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: cancelMyApplicationMock,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: myApplicationsKey(user?.id) }),
  })
}
