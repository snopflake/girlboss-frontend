
import { z } from 'zod'
import {
  apiRequest,
  getStoredAccessToken,
} from '../../auth/api/authApi'

const jobSchema = z.object({
  id: z.string(),
  title: z.string(),
  employmentType: z.string().nullable(),
  location: z.string().nullable(),
  status: z.enum(['DRAFT', 'ACTIVE', 'CLOSED']),
  deadline: z.string().nullable(),
})

const jobsResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({
    jobs: z.array(jobSchema),
    pagination: z.object({
      page: z.number(),
      pageSize: z.number(),
      total: z.number(),
      totalPages: z.number(),
    }),
  }),
})

export type Job = z.infer<typeof jobSchema>

export interface GetJobsParams {
  page?: number
  pageSize?: number
  search?: string
  employmentType?: string
  location?: string
}

export interface JobsResult {
  jobs: Job[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export async function getJobs(
  params: GetJobsParams = {},
): Promise<JobsResult> {
  const query = new URLSearchParams()

  query.set('page', String(params.page ?? 1))
  query.set('pageSize', String(params.pageSize ?? 8))

  if (params.search?.trim()) {
    query.set('search', params.search.trim())
  }

  if (params.employmentType?.trim()) {
    query.set('employmentType', params.employmentType.trim())
  }

  if (params.location?.trim()) {
    query.set('location', params.location.trim())
  }

  const { body } = await apiRequest(
    `/api/jobs?${query.toString()}`,
    { method: 'GET' },
    undefined,
    'layanan lowongan kerja',
  )

  const parsed = jobsResponseSchema.safeParse(body)

  if (!parsed.success) {
    throw new Error('Format data lowongan dari server tidak valid.')
  }

  return parsed.data.data
}

export async function getCompanyJobs(
  params: { page?: number; pageSize?: number } = {},
): Promise<JobsResult> {
  const accessToken = getStoredAccessToken()

  if (!accessToken) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  const query = new URLSearchParams()
  query.set('page', String(params.page ?? 1))
  query.set('pageSize', String(params.pageSize ?? 8))

  const { body } = await apiRequest(
    `/api/company/jobs?${query.toString()}`,
    { method: 'GET' },
    accessToken,
    'layanan lowongan perusahaan',
  )

  const parsed = jobsResponseSchema.safeParse(body)

  if (!parsed.success) {
    throw new Error('Format data lowongan perusahaan tidak valid.')
  }

  return parsed.data.data
}

export type JobStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED'

export async function updateJobStatus(
  id: string,
  status: JobStatus,
): Promise<void> {
  const accessToken = getStoredAccessToken()

  if (!accessToken) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  await apiRequest(
    `/api/company/jobs/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    accessToken,
    'layanan perubahan status lowongan',
  )
}

export async function getCompanyJobById(id: string): Promise<Job> {
  const pageSize = 8
  let page = 1

  while (true) {
    const result = await getCompanyJobs({ page, pageSize })
    const job = result.jobs.find((item) => item.id === id)

    if (job) {
      return job
    }

    if (page >= result.pagination.totalPages) {
      break
    }

    page += 1
  }

  throw new Error(
    'Lowongan tidak ditemukan atau bukan milik perusahaan Anda.',
  )
}

export interface UpdateJobPayload {
  title: string
  employmentType?: string
  location?: string
  deadline?: string
}

export async function updateJob(
  id: string,
  payload: UpdateJobPayload,
): Promise<void> {
  const accessToken = getStoredAccessToken()

  if (!accessToken) {
    throw new Error('Sesi login tidak ditemukan. Silakan login kembali.')
  }

  await apiRequest(
    `/api/company/jobs/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    accessToken,
    'layanan edit lowongan',
  )
}

const jobDetailResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: jobSchema,
})

export async function getPublicJobById(id: string): Promise<Job> {
  const { body } = await apiRequest(
    `/api/jobs/${encodeURIComponent(id)}`,
    { method: 'GET' },
    undefined,
    'layanan detail lowongan',
  )

  const parsed = jobDetailResponseSchema.safeParse(body)

  if (!parsed.success) {
    throw new Error('Format detail lowongan dari server tidak valid.')
  }

  return parsed.data.data
}
