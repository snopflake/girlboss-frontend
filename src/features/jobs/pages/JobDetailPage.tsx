
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { routePaths } from '../../../app/router/routePaths'
import { getPublicJobById, type Job } from '../api/jobsApi'
import styles from './JobDetailPage.module.css'

function formatEmploymentType(value: string | null) {
  if (!value) return 'Tidak disebutkan'

  return value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatDate(value: string | null) {
  if (!value) return 'Tidak ditentukan'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Tanggal tidak valid'

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export default function JobDetailPage() {
  const { id } = useParams()

  const [job, setJob] = useState<Job | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadJob() {
      if (!id) {
        setError('ID lowongan tidak ditemukan.')
        setIsLoading(false)
        return
      }

      try {
        const data = await getPublicJobById(id)

        if (isMounted) {
          setJob(data)
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal mengambil detail lowongan.',
          )
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    void loadJob()

    return () => {
      isMounted = false
    }
  }, [id])

  if (isLoading) {
    return (
      <main className={styles.container}>
        <p className={styles.info}>Memuat detail lowongan...</p>
      </main>
    )
  }

  if (error || !job) {
    return (
      <main className={styles.container}>
        <div className={styles.error}>
          {error || 'Lowongan tidak ditemukan.'}
        </div>

        <Link to={routePaths.jobs} className={styles.backLink}>
          Kembali ke daftar lowongan
        </Link>
      </main>
    )
  }

  return (
    <main className={styles.container}>
      <div className={styles.breadcrumb}>
        <Link to={routePaths.home}>Beranda</Link>
        <span>/</span>
        <Link to={routePaths.jobs}>Lowongan</Link>
        <span>/</span>
        <span>Detail Lowongan</span>
      </div>

      <section className={styles.header}>
        <span className={styles.eyebrow}>GIRLBOSS CAREER</span>

        <h1>{job.title}</h1>

        <div className={styles.metadata}>
          <span>📍 {job.location || 'Lokasi tidak disebutkan'}</span>
          <span>💼 {formatEmploymentType(job.employmentType)}</span>
          <span>📅 Deadline: {formatDate(job.deadline)}</span>
        </div>

        <span className={styles.activeBadge}>
          {job.status === 'ACTIVE' ? 'Sedang Dibuka' : job.status}
        </span>
      </section>

      <section className={styles.contentGrid}>
        <article className={styles.card}>
          <h2>Informasi Lowongan</h2>

          <div className={styles.detailItem}>
            <span>Judul Pekerjaan</span>
            <strong>{job.title}</strong>
          </div>

          <div className={styles.detailItem}>
            <span>Tipe Pekerjaan</span>
            <strong>{formatEmploymentType(job.employmentType)}</strong>
          </div>

          <div className={styles.detailItem}>
            <span>Lokasi</span>
            <strong>{job.location || 'Tidak disebutkan'}</strong>
          </div>

          <div className={styles.detailItem}>
            <span>Batas Waktu Lamaran</span>
            <strong>{formatDate(job.deadline)}</strong>
          </div>
        </article>

        <aside className={styles.card}>
          <h2>Status Lowongan</h2>

          <p className={styles.statusDescription}>
            {job.status === 'ACTIVE'
              ? 'Lowongan ini sedang dibuka dan dapat dilihat oleh pencari kerja.'
              : 'Lowongan ini tidak sedang dibuka untuk publik.'}
          </p>

          <Link to={routePaths.jobs} className={styles.backButton}>
            Lihat Lowongan Lainnya
          </Link>
        </aside>
      </section>
    </main>
  )
}
