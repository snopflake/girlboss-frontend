
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { routePaths } from '../../../app/router/routePaths'
import {
  getCompanyJobById,
  updateJob,
  type Job,
} from '../api/jobsApi'
import styles from './EditJobPage.module.css'

export default function EditJobPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [job, setJob] = useState<Job | null>(null)
  const [title, setTitle] = useState('')
  const [employmentType, setEmploymentType] = useState('')
  const [location, setLocation] = useState('')
  const [deadline, setDeadline] = useState('')

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadJob() {
      if (!id) {
        setError('ID lowongan tidak ditemukan.')
        setIsLoading(false)
        return
      }

      try {
        const data = await getCompanyJobById(id)

        if (!isMounted) return

        setJob(data)
        setTitle(data.title)
        setEmploymentType(data.employmentType ?? '')
        setLocation(data.location ?? '')
        setDeadline(data.deadline?.slice(0, 10) ?? '')
      } catch (err) {
        if (!isMounted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data lowongan.',
        )
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    void loadJob()

    return () => {
      isMounted = false
    }
  }, [id])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!id) {
      setError('ID lowongan tidak ditemukan.')
      return
    }

    if (!title.trim()) {
      setError('Judul lowongan wajib diisi.')
      return
    }

    setError('')
    setSuccess('')
    setIsSaving(true)

    try {
      await updateJob(id, {
        title: title.trim(),
        employmentType: employmentType || undefined,
        location: location.trim() || undefined,
        deadline: deadline || undefined,
      })

      setSuccess('Perubahan lowongan berhasil disimpan.')

      setTimeout(() => {
        navigate(routePaths.company.jobs)
      }, 1000)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan perubahan lowongan.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <main className={styles.container}>
        <p className={styles.info}>Memuat data lowongan...</p>
      </main>
    )
  }

  if (!job) {
    return (
      <main className={styles.container}>
        <div className={styles.alertError}>
          {error || 'Data lowongan tidak ditemukan.'}
        </div>
        <Link to={routePaths.company.jobs} className={styles.backLink}>
          Kembali ke Kelola Lowongan
        </Link>
      </main>
    )
  }

  return (
    <main className={styles.container}>
      <div className={styles.breadcrumb}>
        <Link to={routePaths.company.dashboard}>Dashboard</Link>
        <span>/</span>
        <Link to={routePaths.company.jobs}>Kelola Lowongan</Link>
        <span>/</span>
        <span>Edit Lowongan</span>
      </div>

      <header className={styles.header}>
        <p className={styles.eyebrow}>MANAJEMEN LOWONGAN</p>
        <h1>Edit Lowongan</h1>
        <p>
          Perbarui informasi lowongan pekerjaan yang sudah dibuat oleh
          perusahaan Anda.
        </p>
      </header>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2>Informasi Lowongan</h2>
            <p>Ubah informasi berikut sesuai kebutuhan.</p>
          </div>
          <span className={`${styles.status} ${styles[job.status.toLowerCase()]}`}>
            {job.status}
          </span>
        </div>

        {error && <div className={styles.alertError}>{error}</div>}
        {success && <div className={styles.alertSuccess}>{success}</div>}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="title">Judul Lowongan *</label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Contoh: Frontend Developer"
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="employmentType">Tipe Pekerjaan</label>
            <select
              id="employmentType"
              value={employmentType}
              onChange={(event) => setEmploymentType(event.target.value)}
            >
              <option value="">Pilih tipe pekerjaan</option>
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="CONTRACT">Contract</option>
              <option value="FREELANCE">Freelance</option>
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="location">Lokasi</label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Contoh: Malang, Jawa Timur"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="deadline">Batas Waktu Lamaran</label>
            <input
              id="deadline"
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
          </div>

          <p className={styles.requiredNote}>
            * Wajib diisi
          </p>

          <div className={styles.actions}>
            <Link
              to={routePaths.company.jobs}
              className={styles.cancelButton}
            >
              Batal
            </Link>

            <button type="submit" disabled={isSaving}>
              {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
