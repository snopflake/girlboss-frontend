
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { routePaths } from '../../../app/router/routePaths'
import {
  getCompanyJobs,
  updateJobStatus,
  type Job,
  type JobStatus,
} from '../api/jobsApi'
import styles from './ManageJobsPage.module.css'

function formatDate(date: string | null) {
  if (!date) return 'Tidak ditentukan'

  return new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString(
    'id-ID',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    },
  )
}

function getStatusLabel(status: JobStatus) {
  const labels: Record<JobStatus, string> = {
    DRAFT: 'Draft',
    ACTIVE: 'Aktif',
    CLOSED: 'Ditutup',
  }

  return labels[status]
}

function getEmploymentLabel(type: string | null) {
  if (!type) return 'Tipe tidak ditentukan'

  const labels: Record<string, string> = {
    FULL_TIME: 'Full Time',
    PART_TIME: 'Part Time',
    CONTRACT: 'Contract',
    INTERNSHIP: 'Internship',
    FREELANCE: 'Freelance',
  }

  return labels[type] ?? type
}

export default function ManageJobsPage() {
  const [page, setPage] = useState(1)
  const queryClient = useQueryClient()

  const jobsQuery = useQuery({
    queryKey: ['company-jobs', page],
    queryFn: () => getCompanyJobs({ page, pageSize: 8 }),
  })

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string
      status: JobStatus
    }) => updateJobStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['company-jobs'] })
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })

  const jobs = jobsQuery.data?.jobs ?? []
  const pagination = jobsQuery.data?.pagination
  const mutationError = statusMutation.error

  function handleStatusChange(job: Job) {
    let nextStatus: JobStatus

    if (job.status === 'DRAFT') {
      nextStatus = 'ACTIVE'
    } else if (job.status === 'ACTIVE') {
      nextStatus = 'CLOSED'
    } else {
      return
    }

    const confirmation =
      nextStatus === 'ACTIVE'
        ? `Aktifkan lowongan "${job.title}"?`
        : `Tutup lowongan "${job.title}"?`

    if (window.confirm(confirmation)) {
      statusMutation.mutate({
        id: job.id,
        status: nextStatus,
      })
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.breadcrumb}>
        <Link to={routePaths.company.dashboard}>Dashboard</Link>
        <span>/</span>
        <span>Kelola Lowongan</span>
      </div>

      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>GIRLBOSS COMPANY</p>
          <h1>Kelola Lowongan</h1>
          <p>
            Tinjau, pantau, dan kelola lowongan pekerjaan yang telah
            dibuat oleh perusahaan Anda.
          </p>
        </div>

        <Link to={routePaths.company.newJob} className={styles.addButton}>
          + Tambah Lowongan
        </Link>
      </header>

      <section className={styles.summary}>
        <div className={styles.summaryCard}>
          <span>Total Lowongan</span>
          <strong>{pagination?.total ?? 0}</strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Aktif</span>
          <strong>
            {jobsQuery.isSuccess
              ? jobs.filter((job) => job.status === 'ACTIVE').length
              : '—'}
          </strong>
        </div>
        <div className={styles.summaryCard}>
          <span>Draft</span>
          <strong>
            {jobsQuery.isSuccess
              ? jobs.filter((job) => job.status === 'DRAFT').length
              : '—'}
          </strong>
        </div>
      </section>

      {mutationError && (
        <div className={styles.error} role="alert">
          {mutationError.message}
        </div>
      )}

      {jobsQuery.isPending && (
        <div className={styles.message}>Memuat daftar lowongan...</div>
      )}

      {jobsQuery.isError && (
        <div className={styles.error} role="alert">
          <p>{jobsQuery.error.message}</p>
          <button
            type="button"
            onClick={() => jobsQuery.refetch()}
            className={styles.secondaryButton}
          >
            Coba Lagi
          </button>
        </div>
      )}

      {jobsQuery.isSuccess && jobs.length === 0 && (
        <div className={styles.empty}>
          <h2>Belum Ada Lowongan</h2>
          <p>
            Lowongan yang dibuat perusahaan akan muncul di halaman ini.
          </p>
          <Link to={routePaths.company.newJob} className={styles.addButton}>
            Buat Lowongan Pertama
          </Link>
        </div>
      )}

      {jobsQuery.isSuccess && jobs.length > 0 && (
        <>
          <div className={styles.listHeader}>
            <h2>Daftar Lowongan Saya</h2>
            <span>{pagination?.total ?? jobs.length} lowongan</span>
          </div>

          <div className={styles.jobList}>
            {jobs.map((job) => (
              <article className={styles.jobCard} key={job.id}>
                <div className={styles.jobTop}>
                  <div>
                    <h3>{job.title}</h3>
                    <div className={styles.tags}>
                      <span
                        className={`${styles.status} ${styles[job.status.toLowerCase()]}`}
                      >
                        {getStatusLabel(job.status)}
                      </span>
                      <span className={styles.type}>
                        {getEmploymentLabel(job.employmentType)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.details}>
                  <span>
                    <strong>Lokasi:</strong>{' '}
                    {job.location || 'Tidak ditentukan'}
                  </span>
                  <span>
                    <strong>Deadline:</strong> {formatDate(job.deadline)}
                  </span>
                </div>

                <div className={styles.jobActions}>
                  <Link
                    to={routePaths.company.editJob.replace(':id', job.id)}
                    className={styles.secondaryButton}
                  >
                    Edit
                  </Link>

                  {job.status !== 'CLOSED' && (
                    <button
                      type="button"
                      className={
                        job.status === 'DRAFT'
                          ? styles.activateButton
                          : styles.closeButton
                      }
                      disabled={statusMutation.isPending}
                      onClick={() => handleStatusChange(job)}
                    >
                      {statusMutation.isPending
                        ? 'Memproses...'
                        : job.status === 'DRAFT'
                          ? 'Aktifkan'
                          : 'Tutup Lowongan'}
                    </button>
                  )}

                  {job.status === 'CLOSED' && (
                    <span className={styles.closedNote}>
                      Lowongan telah ditutup
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className={styles.pagination}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Sebelumnya
            </button>

            <span>
              Halaman {pagination?.page ?? page} dari{' '}
              {Math.max(1, pagination?.totalPages ?? 1)}
            </span>

            <button
              type="button"
              disabled={page >= (pagination?.totalPages ?? 1)}
              onClick={() => setPage((current) => current + 1)}
            >
              Selanjutnya
            </button>
          </div>
        </>
      )}
    </main>
  )
}
