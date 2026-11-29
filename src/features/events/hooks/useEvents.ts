import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../../app/providers/useAuth'
import { AuthApiError } from '../../auth/api/authApi'
import {
  cancelEventRegistration,
  listMyEventRegistrationIds,
  registerForEvent,
} from '../api/eventRegistrationsApi'
import { getEventDetail, listAllEvents } from '../api/eventsApi'
import { toggleSavedEventMock } from '../mocks/eventsMockService'
import type { CareerEventWithParticipation } from '../types/event.types'

const eventsKey = (userId: string | undefined) => ['events', userId ?? 'guest'] as const

// Jangan ulangi permintaan untuk error yang tidak akan berubah (validasi/akses).
function retryTransient(failureCount: number, error: Error) {
  return (
    !(error instanceof AuthApiError && error.status && error.status < 500) && failureCount < 1
  )
}

/**
 * ID event yang sudah didaftari pelamar. Bila layanan pendaftaran belum aktif
 * (mis. migration belum dijalankan) daftar event tetap tampil tanpa status.
 */
async function registeredIds(isApplicant: boolean): Promise<Set<string>> {
  if (!isApplicant) return new Set()
  try {
    return await listMyEventRegistrationIds()
  } catch {
    return new Set()
  }
}

function markRegistered(
  event: CareerEventWithParticipation,
  ids: Set<string>,
): CareerEventWithParticipation {
  return {
    ...event,
    participation: { ...event.participation, isRegistered: ids.has(event.id) },
  }
}

export function useEvents() {
  const { user, role } = useAuth()
  const isApplicant = role === 'applicant'

  return useQuery({
    queryKey: eventsKey(user?.id),
    queryFn: async () => {
      const [events, ids] = await Promise.all([listAllEvents(), registeredIds(isApplicant)])
      return events.map((event) => markRegistered(event, ids))
    },
    retry: retryTransient,
  })
}

export function useEvent(id: string | undefined) {
  const { user, role } = useAuth()
  const isApplicant = role === 'applicant'

  return useQuery({
    queryKey: [...eventsKey(user?.id), id],
    queryFn: async () => {
      const [event, ids] = await Promise.all([
        getEventDetail(id ?? ''),
        registeredIds(isApplicant),
      ])
      return event ? markRegistered(event, ids) : null
    },
    enabled: Boolean(id),
    retry: retryTransient,
  })
}

function useInvalidateEvents() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: eventsKey(user?.id) })
}

export function useRegisterForEvent() {
  const invalidate = useInvalidateEvents()
  return useMutation({
    mutationFn: (input: { eventId: string; userId?: string }) => registerForEvent(input.eventId),
    onSettled: invalidate,
  })
}

export function useCancelEventRegistration() {
  const invalidate = useInvalidateEvents()
  return useMutation({
    mutationFn: (input: { eventId: string }) => cancelEventRegistration(input.eventId),
    onSettled: invalidate,
  })
}

/**
 * Backend belum menyediakan simpan event; tombol Simpan dinonaktifkan lewat
 * `eventSavingAvailable`. Hook tetap ada agar dapat diarahkan ke API nanti.
 */
export function useToggleSavedEvent() {
  const invalidate = useInvalidateEvents()
  return useMutation({ mutationFn: toggleSavedEventMock, onSuccess: invalidate })
}
