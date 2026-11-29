import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../app/providers/useAuth'
import { AuthApiError } from '../../auth/api/authApi'
import {
  createCompanyEvent,
  deleteCompanyEvent,
  listAllCompanyEvents,
  updateCompanyEvent,
  updateCompanyEventStatus,
} from '../api/companyEventsApi'

const companyEventsKey = (userId: string | undefined) =>
  ['events', 'company', userId] as const

export function useCompanyEvents() {
  const { user } = useAuth()

  return useQuery({
    queryKey: companyEventsKey(user?.id),
    queryFn: listAllCompanyEvents,
    enabled: Boolean(user?.id),
    // Jangan ulangi permintaan untuk error yang tidak akan berubah (sesi/akses/migration).
    retry: (failureCount, error) =>
      !(error instanceof AuthApiError && error.status) && failureCount < 1,
  })
}

function useCompanyEventMutation<TInput, TData>(mutationFn: (input: TInput) => Promise<TData>) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    // Event publik ikut berubah saat status/isi event perusahaan berubah.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: companyEventsKey(user?.id) }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]),
  })
}

export function useCreateCompanyEvent() {
  return useCompanyEventMutation(createCompanyEvent)
}

export function useUpdateCompanyEvent() {
  return useCompanyEventMutation(updateCompanyEvent)
}

export function useUpdateCompanyEventStatus() {
  return useCompanyEventMutation(updateCompanyEventStatus)
}

export function useDeleteCompanyEvent() {
  return useCompanyEventMutation(deleteCompanyEvent)
}
