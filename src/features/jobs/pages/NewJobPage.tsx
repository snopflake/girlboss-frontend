
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { getStoredAccessToken, apiRequest } from '../../auth/api/authApi'
import { routePaths } from '../../../app/router/routePaths'
import styles from './NewJobPage.module.css'

export default function NewJobPage() {
  const navigate = useNavigate()

  const [title, setTitle] = useState('')
  const [employmentType, setEmploymentType] = useState('FULL_TIME')
  const [location, setLocation] = useState('')
  const [deadline, setDeadline] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!title.trim()) {
      setError('Judul lowongan wajib diisi.')
      return
    }

    if (deadline && deadline < new Date().toLocaleDateString('en-CA')) {
      setError('Deadline tidak boleh sebelum tanggal hari ini.')
      return
    }

    setLoading(true)

    try {
      const accessToken = getStoredAccessToken()

      if (!accessToken) {
        throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
      }

      await apiRequest(
        '/api/company/jobs',
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            employmentType,
            location: location.trim() || undefined,
            deadline: deadline || undefined,
          }),
        },
        accessToken,
        'layanan lowongan kerja',
      )

      setSuccess('Lowongan berhasil disimpan sebagai Draft.')

      setTimeout(() => {
        navigate(routePaths.company.jobs)
      }, 1000)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menyimpan lowongan.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.breadcrumb}>
        <span>Dashboard</span>
        <span>/</span>
        <button
          type="button"
          onClick={() => navigate(routePaths.company.jobs)}
        >
          Kelola Lowongan
        </button>
        <span>/</span>
        <span>Tambah Lowongan</span>
      </div>

      <header className={styles.header}>
        <p className={styles.eyebrow}>GIRLBOSS</p>
        <h1>Tambah Lowongan</h1>
        <p>
          Lengkapi informasi posisi pekerjaan untuk mulai membuat lowongan
          baru.
        </p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit}>
        <section className={styles.section}>
          <h2>Informasi Lowongan</h2>
          <p className={styles.description}>
            Masukkan informasi dasar mengenai pekerjaan yang ditawarkan.
          </p>

          <div className={styles.field}>
            <label htmlFor="title">
              Judul Lowongan <span>*</span>
            </label>
            <input
              id="title"
              type="text"
              placeholder="Contoh: Frontend Developer"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="employmentType">
              Tipe Pekerjaan <span>*</span>
            </label>
            <select
              id="employmentType"
              value={employmentType}
              onChange={(event) => setEmploymentType(event.target.value)}
              required
            >
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="FREELANCE">Freelance</option>
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="location">Lokasi Pekerjaan</label>
            <input
              id="location"
              type="text"
              placeholder="Contoh: Malang, Jawa Timur"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="deadline">Deadline Lamaran</label>
            <input
              id="deadline"
              type="date"
              min={new Date().toLocaleDateString('en-CA')}
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
          </div>
        </section>

        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className={styles.success} role="status">
            {success}
          </div>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={() => navigate(routePaths.company.jobs)}
            disabled={loading}
          >
            Batal
          </button>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={loading}
          >
            {loading ? 'Menyimpan...' : 'Simpan Lowongan'}
          </button>
        </div>

        <p className={styles.note}>
          Lowongan yang disimpan akan berstatus Draft. Kamu dapat
          mengaktifkannya melalui halaman Kelola Lowongan jika memenuhi
          persyaratan publikasi.
        </p>
      </form>
    </main>
  )
}
