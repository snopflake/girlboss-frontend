import { useQuery } from '@tanstack/react-query'
import { Users, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Button, IconButton } from '../../../design-system/components'
import { eventRegistrationErrorMessage, listEventRegistrants } from '../api/eventRegistrationsApi'
import type { CompanyEvent } from '../api/companyEventsApi'
import styles from './EventRegistrantsDialog.module.css'

const registeredAtFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

interface EventRegistrantsDialogProps {
  event: CompanyEvent | null
  onClose(): void
}

/** Daftar pelamar yang mendaftar ke event milik perusahaan (elemen <dialog> native). */
export function EventRegistrantsDialog({ event, onClose }: EventRegistrantsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const registrantsQuery = useQuery({
    queryKey: ['events', 'company', 'registrants', event?.id],
    queryFn: () => listEventRegistrants(event?.id ?? ''),
    enabled: Boolean(event),
    retry: false,
  })

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (event && !dialog.open) dialog.showModal()
    if (!event && dialog.open) dialog.close()
  }, [event])

  const registrants = registrantsQuery.data ?? []

  let content
  if (registrantsQuery.isPending) {
    content = (
      <p className={styles.state} role="status">
        Memuat pendaftar…
      </p>
    )
  } else if (registrantsQuery.isError) {
    content = (
      <div className={styles.state} role="alert">
        <p>{eventRegistrationErrorMessage(registrantsQuery.error)}</p>
        <Button
          variant="outline"
          size="small"
          onClick={() => void registrantsQuery.refetch()}
          disabled={registrantsQuery.isFetching}
        >
          Coba Lagi
        </Button>
      </div>
    )
  } else if (registrants.length === 0) {
    content = (
      <p className={styles.state} role="status">
        Belum ada pelamar yang mendaftar ke event ini.
      </p>
    )
  } else {
    content = (
      <ol className={styles.list}>
        {registrants.map((registrant) => (
          <li key={registrant.id} className={styles.item}>
            <span className={styles.avatar} aria-hidden="true">
              {registrant.fullName.charAt(0).toUpperCase()}
            </span>
            <span className={styles.text}>
              <span className={styles.name}>{registrant.fullName}</span>
              {registrant.headline && (
                <span className={styles.headline}>{registrant.headline}</span>
              )}
            </span>
            <time className={styles.time} dateTime={registrant.registeredAt}>
              {registeredAtFormatter.format(new Date(registrant.registeredAt))}
            </time>
          </li>
        ))}
      </ol>
    )
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget) onClose()
      }}
    >
      {event && (
        <div className={styles.panel}>
          <header className={styles.header}>
            <div>
              <h2 id={titleId} className={styles.title}>
                Pendaftar Event
              </h2>
              <p className={styles.subtitle}>
                {event.title}
                {registrantsQuery.isSuccess && (
                  <>
                    {' • '}
                    <Users aria-hidden="true" size={14} /> {registrants.length} pendaftar
                  </>
                )}
              </p>
            </div>
            <IconButton aria-label="Tutup daftar pendaftar" icon={<X size={18} />} onClick={onClose} />
          </header>
          <div className={styles.body}>{content}</div>
        </div>
      )}
    </dialog>
  )
}
