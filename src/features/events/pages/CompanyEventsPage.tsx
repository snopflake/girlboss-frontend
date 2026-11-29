import { CalendarPlus, CalendarX2, CircleAlert, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { routePaths } from '../../../app/router/routePaths'
import { Badge, Button, Card } from '../../../design-system/components'
import {
  companyEventErrorMessage,
  type CompanyEvent,
  type CompanyEventInput,
} from '../api/companyEventsApi'
import { toCareerEvent } from '../api/eventsApi'
import { CompanyEventFormDialog } from '../components/CompanyEventFormDialog'
import { EventCalendar } from '../components/EventCalendar'
import { EventRegistrantsDialog } from '../components/EventRegistrantsDialog'
import { EventsSkeleton } from '../components/EventsSkeleton'
import { EventsStateCard } from '../components/EventsStateCard'
import { EventViewToggle, type EventViewMode } from '../components/EventViewToggle'
import {
  useCompanyEvents,
  useCreateCompanyEvent,
  useDeleteCompanyEvent,
  useUpdateCompanyEvent,
  useUpdateCompanyEventStatus,
} from '../hooks/useCompanyEvents'
import { formatEventDate, formatEventTimeRange } from '../utils/eventFormat'
import styles from './CompanyEventsPage.module.css'

interface Feedback {
  variant: 'success' | 'danger'
  text: string
}

export default function CompanyEventsPage() {
  const headingId = useId()
  const panelId = useId()
  const [searchParams, setSearchParams] = useSearchParams()
  const [view, setView] = useState<EventViewMode>('list')
  const [formTarget, setFormTarget] = useState<CompanyEvent | 'new' | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [registrantsEvent, setRegistrantsEvent] = useState<CompanyEvent | null>(null)
  // Waktu acuan diambil sekali saat halaman dibuka (render tetap murni).
  const [now] = useState(() => Date.now())

  const eventsQuery = useCompanyEvents()
  const createMutation = useCreateCompanyEvent()
  const updateMutation = useUpdateCompanyEvent()
  const statusMutation = useUpdateCompanyEventStatus()
  const deleteMutation = useDeleteCompanyEvent()

  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data])
  const calendarEvents = useMemo(
    () => events.map((event) => toCareerEvent({ ...event, status: 'PUBLISHED' })),
    [events],
  )

  // Klik event di kalender → /company/events?edit=<id> → buka form edit.
  const editId = searchParams.get('edit')
  const editTarget = editId ? events.find((event) => event.id === editId) ?? null : null
  const activeTarget = formTarget ?? editTarget

  function openForm(target: CompanyEvent | 'new') {
    setFormError(null)
    setFormTarget(target)
  }

  function closeForm() {
    setFormTarget(null)
    setFormError(null)
    if (editId) setSearchParams({}, { replace: true })
  }

  function submitForm(input: CompanyEventInput) {
    setFormError(null)
    const target = activeTarget
    const options = {
      onSuccess: () => {
        setFeedback({
          variant: 'success' as const,
          text:
            target === 'new'
              ? `Event "${input.title}" disimpan sebagai draft.`
              : `Event "${input.title}" berhasil diperbarui.`,
        })
        closeForm()
      },
      onError: (error: Error) => setFormError(companyEventErrorMessage(error)),
    }

    if (target === 'new' || !target) {
      createMutation.mutate(input, options)
    } else {
      updateMutation.mutate({ id: target.id, changes: input }, options)
    }
  }

  function toggleStatus(event: CompanyEvent) {
    const next = event.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED'
    setFeedback(null)
    statusMutation.mutate(
      { id: event.id, status: next },
      {
        onSuccess: () =>
          setFeedback({
            variant: 'success',
            text:
              next === 'PUBLISHED'
                ? `Event "${event.title}" dipublikasikan dan tampil di kalender publik.`
                : `Event "${event.title}" dikembalikan ke draft.`,
          }),
        onError: (error) =>
          setFeedback({ variant: 'danger', text: companyEventErrorMessage(error) }),
      },
    )
  }

  function removeEvent(event: CompanyEvent) {
    if (!window.confirm(`Hapus event "${event.title}"? Tindakan ini tidak dapat dibatalkan.`)) return
    setFeedback(null)
    deleteMutation.mutate(event.id, {
      onSuccess: () => setFeedback({ variant: 'success', text: `Event "${event.title}" dihapus.` }),
      onError: (error) => setFeedback({ variant: 'danger', text: companyEventErrorMessage(error) }),
    })
  }

  const busyId =
    (statusMutation.isPending && statusMutation.variables?.id) ||
    (deleteMutation.isPending && deleteMutation.variables) ||
    null

  let content
  if (eventsQuery.isPending) {
    content = <EventsSkeleton label="Memuat event perusahaan…" />
  } else if (eventsQuery.isError) {
    content = (
      <EventsStateCard
        icon={CircleAlert}
        tone="danger"
        role="alert"
        title="Gagal memuat event"
        description={companyEventErrorMessage(eventsQuery.error)}
        action={
          <Button
            variant="outline"
            onClick={() => void eventsQuery.refetch()}
            disabled={eventsQuery.isFetching}
          >
            {eventsQuery.isFetching ? 'Memuat ulang…' : 'Coba Lagi'}
          </Button>
        }
      />
    )
  } else if (events.length === 0) {
    content = (
      <EventsStateCard
        icon={CalendarX2}
        title="Belum ada event"
        description="Buat event, workshop, atau webinar untuk menjangkau talenta perempuan."
        action={
          <Button leadingIcon={<CalendarPlus size={16} />} onClick={() => openForm('new')}>
            Tambah Event
          </Button>
        }
      />
    )
  } else if (view === 'calendar') {
    content = (
      <EventCalendar
        events={calendarEvents}
        getDetailPath={(id) => `${routePaths.company.events}?edit=${encodeURIComponent(id)}`}
      />
    )
  } else {
    content = (
      <ul className={styles.list} aria-label="Daftar event perusahaan">
        {events.map((event) => {
          const isPublished = event.status === 'PUBLISHED'
          const isBusy = busyId === event.id
          const isPast = new Date(event.startDateTime).getTime() < now
          return (
            <li key={event.id}>
              <Card variant="outlined" className={styles.item} aria-busy={isBusy || undefined}>
                <div className={styles.itemMain}>
                  <div className={styles.itemHeading}>
                    <h2 className={styles.itemTitle}>{event.title}</h2>
                    <Badge variant={isPublished ? 'success' : 'neutral'}>
                      {isPublished ? 'Dipublikasikan' : 'Draft'}
                    </Badge>
                    {isPast && <Badge variant="warning">Sudah lewat</Badge>}
                  </div>
                  <p className={styles.itemMeta}>
                    <time dateTime={event.startDateTime}>
                      {formatEventDate(event.startDateTime)}
                    </time>
                    {' • '}
                    {formatEventTimeRange({ startsAt: event.startDateTime, endsAt: null })}
                    {event.category && ` • ${event.category}`}
                    {event.eventType && ` • ${event.eventType}`}
                  </p>
                </div>
                <div className={styles.itemActions}>
                  <Button
                    size="small"
                    variant="outline"
                    className={styles.brandOutline}
                    leadingIcon={<Users size={14} />}
                    onClick={() => setRegistrantsEvent(event)}
                    aria-label={`Lihat pendaftar event ${event.title}`}
                  >
                    Pendaftar
                  </Button>
                  <Button
                    size="small"
                    variant="outline"
                    className={styles.brandOutline}
                    leadingIcon={<Pencil size={14} />}
                    onClick={() => openForm(event)}
                    disabled={isBusy}
                    aria-label={`Edit event ${event.title}`}
                  >
                    Edit
                  </Button>
                  <Button
                    size="small"
                    variant={isPublished ? 'outline' : 'primary'}
                    onClick={() => toggleStatus(event)}
                    disabled={isBusy || (!isPublished && isPast)}
                    title={!isPublished && isPast ? 'Event yang sudah lewat tidak dapat dipublikasikan' : undefined}
                  >
                    {isPublished ? 'Jadikan Draft' : 'Publikasikan'}
                  </Button>
                  <Button
                    size="small"
                    variant="outline"
                    className={styles.dangerOutline}
                    leadingIcon={<Trash2 size={14} />}
                    onClick={() => removeEvent(event)}
                    disabled={isBusy}
                    aria-label={`Hapus event ${event.title}`}
                  >
                    Hapus
                  </Button>
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <section className={styles.page} aria-labelledby={headingId}>
      <header className={styles.header}>
        <div>
          <h1 id={headingId} className={styles.title}>
            Event Saya
          </h1>
          <p className={styles.description}>
            Kelola event perusahaan. Event yang dipublikasikan tampil di kalender acara publik.
          </p>
        </div>
        <Button leadingIcon={<Plus size={16} />} onClick={() => openForm('new')}>
          Tambah Event
        </Button>
      </header>

      {feedback && (
        <p
          className={[styles.feedback, styles[feedback.variant]].join(' ')}
          role={feedback.variant === 'danger' ? 'alert' : 'status'}
        >
          {feedback.text}
        </p>
      )}

      {events.length > 0 && <EventViewToggle value={view} onChange={setView} panelId={panelId} />}

      <div
        id={panelId}
        role={events.length > 0 ? 'tabpanel' : undefined}
        aria-labelledby={events.length > 0 ? `${panelId}-tab-${view}` : undefined}
        className={styles.panel}
      >
        {content}
      </div>

      <EventRegistrantsDialog
        event={registrantsEvent}
        onClose={() => setRegistrantsEvent(null)}
      />

      <CompanyEventFormDialog
        target={activeTarget}
        isSaving={createMutation.isPending || updateMutation.isPending}
        errorMessage={formError}
        onClose={closeForm}
        onSubmit={submitForm}
      />
    </section>
  )
}
