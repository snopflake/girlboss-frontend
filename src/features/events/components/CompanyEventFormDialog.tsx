import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button, FormField, IconButton, Input, Select } from '../../../design-system/components'
import {
  isoToLocalDateTime,
  localDateTimeToIso,
  type CompanyEvent,
  type CompanyEventInput,
} from '../api/companyEventsApi'
import { eventCategoryLabels } from '../utils/eventFormat'
import styles from './CompanyEventFormDialog.module.css'

const eventTypeOptions = ['Online', 'Offline', 'Hybrid']

const formSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Judul event wajib diisi.')
    .max(200, 'Judul maksimal 200 karakter.'),
  category: z.string(),
  eventType: z.string(),
  startLocal: z
    .string()
    .min(1, 'Tanggal & jam mulai wajib diisi.')
    .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Tanggal tidak valid.')
    .refine((value) => new Date(value).getTime() > Date.now(), 'Waktu event harus di masa depan.'),
})

type FormValues = z.infer<typeof formSchema>

interface CompanyEventFormDialogProps {
  /** null = tertutup, 'new' = tambah, CompanyEvent = edit. */
  target: CompanyEvent | 'new' | null
  isSaving: boolean
  errorMessage: string | null
  onClose(): void
  onSubmit(input: CompanyEventInput): void
}

function toFormValues(target: CompanyEvent | 'new' | null): FormValues {
  if (!target || target === 'new') {
    return { title: '', category: '', eventType: '', startLocal: '' }
  }
  return {
    title: target.title,
    category: target.category ?? '',
    eventType: target.eventType ?? '',
    startLocal: isoToLocalDateTime(target.startDateTime),
  }
}

/** Dialog tambah/edit event perusahaan (elemen <dialog> native). */
export function CompanyEventFormDialog({
  target,
  isSaving,
  errorMessage,
  onClose,
  onSubmit,
}: CompanyEventFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const isEdit = target !== null && target !== 'new'
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: toFormValues(target),
    mode: 'onTouched',
  })

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (target && !dialog.open) {
      reset(toFormValues(target))
      dialog.showModal()
    }
    if (!target && dialog.open) dialog.close()
  }, [target, reset])

  // Kategori lama dari backend yang tidak ada di daftar tetap bisa dipilih.
  const categories = Object.values(eventCategoryLabels)
  const currentCategory = isEdit ? target.category : null
  const categoryOptions =
    currentCategory && !categories.includes(currentCategory)
      ? [currentCategory, ...categories]
      : categories
  const currentType = isEdit ? target.eventType : null
  const typeOptions =
    currentType && !eventTypeOptions.includes(currentType)
      ? [currentType, ...eventTypeOptions]
      : eventTypeOptions

  const submit = handleSubmit((values) =>
    onSubmit({
      title: values.title.trim(),
      category: values.category || null,
      eventType: values.eventType || null,
      startDateTime: localDateTimeToIso(values.startLocal),
    }),
  )

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose()
      }}
    >
      {target && (
        <form onSubmit={submit} noValidate className={styles.panel}>
          <header className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              {isEdit ? 'Edit Event' : 'Tambah Event'}
            </h2>
            <IconButton
              aria-label="Tutup form event"
              icon={<X size={18} />}
              onClick={onClose}
              disabled={isSaving}
            />
          </header>

          <div className={styles.body}>
            <FormField id="company-event-title" label="Judul Event" required error={errors.title?.message}>
              {(controlProps) => (
                <Input
                  {...controlProps}
                  {...register('title')}
                  placeholder="mis. Workshop Menulis CV untuk Perempuan"
                  maxLength={200}
                />
              )}
            </FormField>

            <div className={styles.grid}>
              <FormField id="company-event-category" label="Kategori">
                {(controlProps) => (
                  <Select {...controlProps} {...register('category')}>
                    <option value="">Pilih kategori</option>
                    {categoryOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>

              <FormField id="company-event-type" label="Format">
                {(controlProps) => (
                  <Select {...controlProps} {...register('eventType')}>
                    <option value="">Pilih format</option>
                    {typeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
            </div>

            <FormField
              id="company-event-start"
              label="Tanggal & Jam Mulai"
              required
              hint="Sesuai zona waktu perangkat Anda"
              error={errors.startLocal?.message}
            >
              {(controlProps) => (
                <Input {...controlProps} {...register('startLocal')} type="datetime-local" />
              )}
            </FormField>

            {!isEdit && (
              <p className={styles.note}>
                Event baru disimpan sebagai <strong>Draft</strong>. Publikasikan dari daftar event
                agar tampil di kalender publik.
              </p>
            )}
            {errorMessage && (
              <p className={styles.error} role="alert">
                {errorMessage}
              </p>
            )}
          </div>

          <footer className={styles.footer}>
            <Button variant="outline" onClick={onClose} disabled={isSaving}>
              Batal
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Menyimpan…' : isEdit ? 'Simpan Perubahan' : 'Simpan sebagai Draft'}
            </Button>
          </footer>
        </form>
      )}
    </dialog>
  )
}
