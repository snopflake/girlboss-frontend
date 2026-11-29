import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  Search,
  MapPin,
  BriefcaseBusiness,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'

import { routePaths } from '../../../app/router/routePaths'
import { Button, Card, Input, Select, Badge } from '../../../design-system/components'
import { getJobs } from '../api/jobsApi'
import styles from './ApplicantJobsPage.module.css'

const PAGE_SIZE = 8

function formatDeadline(deadline: string | null) {
  if (!deadline) return 'Tidak ditentukan'

  const date = new Date(`${deadline}T00:00:00`)

  if (Number.isNaN(date.getTime())) return deadline

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function getEmploymentLabel(value: string | null) {
  if (!value) return 'Tipe kerja tidak disebutkan'

  return value.replaceAll('_', ' ')
}

export default function ApplicantJobsPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('')
  const [employmentType, setEmploymentType] = useState('')
  const [page, setPage] = useState(1)

  // Jeda pencarian agar request tidak dikirim setiap kali mengetik.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 400)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  const jobsQuery = useQuery({
    queryKey: ['jobs', { page, search, location, employmentType }],
    queryFn: () =>
      getJobs({
        page,
        pageSize: PAGE_SIZE,
        search,
        location,
        employmentType,
      }),
  })

  const jobs = jobsQuery.data?.jobs ?? []
  const pagination = jobsQuery.data?.pagination

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setLocation('')
    setEmploymentType('')
    setPage(1)
  }

  function changeLocation(value: string) {
    setLocation(value)
    setPage(1)
  }

  function changeEmploymentType(value: string) {
    setEmploymentType(value)
    setPage(1)
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to={routePaths.applicant.dashboard}>Beranda Pelamar</Link>
          <span>/</span>
          <span>Lowongan Kerja</span>
        </nav>

        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>CAREER OPPORTUNITIES</p>
            <h1>Temukan Lowongan Kerja</h1>
            <p className={styles.description}>
              Jelajahi berbagai kesempatan kerja dan temukan posisi yang
              sesuai dengan rencana kariermu.
            </p>
          </div>
        </header>

        <Card className={styles.filterCard}>
          <div className={styles.searchField}>
            <label htmlFor="job-search">Cari posisi pekerjaan</label>
            <Input
              id="job-search"
              type="search"
              placeholder="Contoh: UI/UX Designer, Data Analyst..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              startAdornment={<Search size={18} />}
            />
          </div>

          <div className={styles.filterField}>
            <label htmlFor="job-location">Lokasi</label>
            <Input
              id="job-location"
              placeholder="Masukkan lokasi"
              value={location}
              onChange={(event) => changeLocation(event.target.value)}
              startAdornment={<MapPin size={18} />}
            />
          </div>

          <div className={styles.filterField}>
            <label htmlFor="job-type">Tipe pekerjaan</label>
            <Select
              id="job-type"
              value={employmentType}
              onChange={(event) =>
                changeEmploymentType(event.target.value)
              }
            >
              <option value="">Semua tipe</option>
              <option value="FULL_TIME">Full-time</option>
              <option value="PART_TIME">Part-time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="FREELANCE">Freelance</option>
            </Select>
          </div>

          <Button
            type="button"
            variant="outline"
            className={styles.resetButton}
            onClick={resetFilters}
            leadingIcon={<RotateCcw size={16} />}
          >
            Reset
          </Button>
        </Card>

        <section className={styles.resultsSection}>
          <div className={styles.resultsHeader}>
            <div>
              <h2>Daftar Lowongan</h2>
              <p>
                {pagination
                  ? `${pagination.total} lowongan ditemukan`
                  : 'Lowongan kerja yang tersedia'}
              </p>
            </div>
          </div>

          {jobsQuery.isLoading && (
            <div className={styles.messageState}>
              <div className={styles.spinner} />
              <p>Sedang memuat daftar lowongan...</p>
            </div>
          )}

          {jobsQuery.isError && (
            <Card className={styles.messageCard}>
              <div className={styles.errorIcon}>!</div>
              <h3>Lowongan belum dapat dimuat</h3>
              <p>
                {jobsQuery.error instanceof Error
                  ? jobsQuery.error.message
                  : 'Terjadi kesalahan saat mengambil data.'}
              </p>
              <Button
                type="button"
                onClick={() => void jobsQuery.refetch()}
              >
                Coba Lagi
              </Button>
            </Card>
          )}

          {!jobsQuery.isLoading &&
            !jobsQuery.isError &&
            jobs.length === 0 && (
              <Card className={styles.messageCard}>
                <div className={styles.emptyIcon}>
                  <Search size={28} />
                </div>
                <h3>Lowongan tidak ditemukan</h3>
                <p>
                  Belum ada lowongan yang sesuai dengan kata kunci atau
                  filter yang kamu pilih.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetFilters}
                >
                  Hapus Filter
                </Button>
              </Card>
            )}

          {!jobsQuery.isLoading &&
            !jobsQuery.isError &&
            jobs.length > 0 && (
              <>
                <div className={styles.jobList}>
                  {jobs.map((job) => (
                    <Card key={job.id} className={styles.jobCard}>
                      <div className={styles.jobTop}>
                        <div className={styles.jobHeading}>
                          <h3>{job.title}</h3>
                          <Badge variant="success">Aktif</Badge>
                        </div>
                      </div>

                      <div className={styles.jobMeta}>
                        <span>
                          <BriefcaseBusiness size={16} />
                          {getEmploymentLabel(job.employmentType)}
                        </span>
                        <span>
                          <MapPin size={16} />
                          {job.location || 'Lokasi tidak disebutkan'}
                        </span>
                        <span>
                          <CalendarDays size={16} />
                          Deadline: {formatDeadline(job.deadline)}
                        </span>
                      </div>

                      <div className={styles.jobFooter}>
                        <span className={styles.jobStatus}>
                          Status: {job.status === 'ACTIVE' ? 'Aktif' : job.status}
                        </span>
                        <Link
                          to={`/applicant/jobs/${job.id}`}
                          className={styles.detailLink}
                        >
                          Lihat Detail
                          <ChevronRight size={17} />
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>

                {pagination && pagination.totalPages > 1 && (
                  <div className={styles.pagination}>
                    <Button
                      variant="outline"
                      size="small"
                      disabled={page <= 1}
                      onClick={() => setPage((current) => current - 1)}
                      leadingIcon={<ChevronLeft size={16} />}
                    >
                      Sebelumnya
                    </Button>

                    <span>
                      Halaman {pagination.page} dari {pagination.totalPages}
                    </span>

                    <Button
                      variant="outline"
                      size="small"
                      disabled={page >= pagination.totalPages}
                      onClick={() => setPage((current) => current + 1)}
                      trailingIcon={<ChevronRight size={16} />}
                    >
                      Berikutnya
                    </Button>
                  </div>
                )}
              </>
            )}
        </section>
      </div>
    </main>
  )
}
