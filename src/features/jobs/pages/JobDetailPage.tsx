import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { routePaths } from '../../../app/router/routePaths'
import { Button, Select, Textarea } from '../../../design-system/components'
import {
  getMyApplicationForJob,
  submitJobApplication,
} from '../../applications/api/myApplicationsApi'
import { ApplicationStatusBadge } from '../../applications/components/ApplicationStatusBadge'
import type { ApplicationStatus } from '../../applications/types/application.types'
import { listApplicantCvs } from '../../cv-analyzer/api/cvAnalyzerApi'
import type { CvDocument } from '../../cv-analyzer/types/cvAnalyzer'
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

interface ApplicantApplicationSummary {
  id: string
  status: ApplicationStatus
}

export default function JobDetailPage({
  audience = 'public',
}: {
  audience?: 'public' | 'applicant'
}) {
  const { id } = useParams()
  const isApplicant = audience === 'applicant'
  const jobsPath = isApplicant ? routePaths.applicant.jobs : routePaths.jobs
  const homePath = isApplicant
    ? routePaths.applicant.dashboard
    : routePaths.home

  const [job, setJob] = useState<Job | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [application, setApplication] =
    useState<ApplicantApplicationSummary | null>(null)
  const [cvs, setCvs] = useState<CvDocument[]>([])
  const [selectedCvId, setSelectedCvId] = useState('')
  const [coverLetter, setCoverLetter] = useState('')
  const [isApplicationLoading, setIsApplicationLoading] = useState(isApplicant)
  const [applicationError, setApplicationError] = useState('')
  const [applicationNotice, setApplicationNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [applicationReload, setApplicationReload] = useState(0)

  useEffect(() => {
    let isMounted = true

    async function loadJob() {
      setJob(null)
      setError('')
      setIsLoading(true)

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

  useEffect(() => {
    if (!isApplicant) {
      return
    }

    let isMounted = true

    async function loadApplicantData() {
      setIsApplicationLoading(true)
      setApplicationError('')
      setApplicationNotice('')

      if (!id) {
        setApplicationError('ID lowongan tidak ditemukan.')
        setIsApplicationLoading(false)
        return
      }

      try {
        const [documents, existingApplication] = await Promise.all([
          listApplicantCvs(),
          getMyApplicationForJob(id),
        ])

        if (!isMounted) return
        setCvs(documents)
        setSelectedCvId((current) =>
          documents.some((document) => document.id === current)
            ? current
            : (documents[0]?.id ?? ''),
        )
        setApplication(
          existingApplication
            ? {
                id: existingApplication.id,
                status: existingApplication.status,
              }
            : null,
        )
      } catch (err) {
        if (isMounted) {
          setApplicationError(
            err instanceof Error
              ? err.message
              : 'Data lamaran belum dapat diperiksa.',
          )
        }
      } finally {
        if (isMounted) {
          setIsApplicationLoading(false)
        }
      }
    }

    void loadApplicantData()

    return () => {
      isMounted = false
    }
  }, [applicationReload, id, isApplicant])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!id || !selectedCvId || isSubmitting) return

    setIsSubmitting(true)
    setApplicationError('')
    setApplicationNotice('')

    try {
      const submitted = await submitJobApplication({
        jobId: id,
        cvId: selectedCvId,
        coverLetter,
      })
      setApplication({ id: submitted.id, status: submitted.status })
      setApplicationNotice('Lamaran berhasil dikirim.')
    } catch (err) {
      setApplicationError(
        err instanceof Error
          ? err.message
          : 'Lamaran belum dapat dikirim. Coba lagi.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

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

        <Link to={jobsPath} className={styles.backLink}>
          Kembali ke daftar lowongan
        </Link>
      </main>
    )
  }

  return (
    <main className={styles.container}>
      <div className={styles.breadcrumb}>
        <Link to={homePath}>{isApplicant ? 'Beranda Pelamar' : 'Beranda'}</Link>
        <span>/</span>
        <Link to={jobsPath}>Lowongan</Link>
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
          {isApplicant ? (
            <>
              <h2>{application ? 'Status Lamaran' : 'Ajukan Lamaran'}</h2>

              {isApplicationLoading && (
                <p className={styles.statusDescription} role="status">
                  Memeriksa status lamaran dan CV tersimpan...
                </p>
              )}

              {applicationError && (
                <div className={styles.applicationError} role="alert">
                  <p>{applicationError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="small"
                    onClick={() => setApplicationReload((value) => value + 1)}
                  >
                    Coba Lagi
                  </Button>
                </div>
              )}

              {!isApplicationLoading && !applicationError && application && (
                <div className={styles.applicationStatus}>
                  <p>Lamaranmu untuk lowongan ini sudah tercatat.</p>
                  <ApplicationStatusBadge status={application.status} />
                  {applicationNotice && (
                    <p className={styles.successMessage} role="status">
                      {applicationNotice}
                    </p>
                  )}
                  <Link
                    to={`/applicant/applications/${application.id}`}
                    className={styles.backButton}
                  >
                    Lihat Detail Lamaran
                  </Link>
                </div>
              )}

              {!isApplicationLoading &&
                !applicationError &&
                !application &&
                cvs.length === 0 && (
                  <div className={styles.applicationStatus}>
                    <p>
                      Kamu perlu mengunggah CV terlebih dahulu sebelum melamar.
                    </p>
                    <Link
                      to={routePaths.applicant.cvAnalyzer}
                      className={styles.backButton}
                    >
                      Unggah CV
                    </Link>
                  </div>
                )}

              {!isApplicationLoading &&
                !applicationError &&
                !application &&
                cvs.length > 0 && (
                  <form className={styles.applicationForm} onSubmit={handleSubmit}>
                    <p className={styles.statusDescription}>
                      Pilih CV yang sudah tersimpan. Satu akun hanya dapat
                      mengirim satu lamaran untuk lowongan ini.
                    </p>

                    <label htmlFor="application-cv">CV yang digunakan</label>
                    <Select
                      id="application-cv"
                      value={selectedCvId}
                      onChange={(event) => setSelectedCvId(event.target.value)}
                      disabled={isSubmitting}
                      required
                    >
                      {cvs.map((document) => (
                        <option key={document.id} value={document.id}>
                          {document.name} ({document.format})
                        </option>
                      ))}
                    </Select>

                    <label htmlFor="application-cover-letter">
                      Surat pengantar <span>(opsional)</span>
                    </label>
                    <Textarea
                      id="application-cover-letter"
                      value={coverLetter}
                      onChange={(event) => setCoverLetter(event.target.value)}
                      maxLength={10_000}
                      rows={6}
                      disabled={isSubmitting}
                      placeholder="Ceritakan singkat alasan kamu cocok untuk posisi ini."
                    />

                    <Button
                      type="submit"
                      disabled={!selectedCvId || isSubmitting || job.status !== 'ACTIVE'}
                    >
                      {isSubmitting ? 'Mengirim Lamaran...' : 'Kirim Lamaran'}
                    </Button>
                  </form>
                )}
            </>
          ) : (
            <>
              <h2>Status Lowongan</h2>

              <p className={styles.statusDescription}>
                {job.status === 'ACTIVE'
                  ? 'Lowongan ini sedang dibuka dan dapat dilihat oleh pencari kerja.'
                  : 'Lowongan ini tidak sedang dibuka untuk publik.'}
              </p>

              <Link to={routePaths.jobs} className={styles.backButton}>
                Lihat Lowongan Lainnya
              </Link>
            </>
          )}
        </aside>
      </section>
    </main>
  )
}
