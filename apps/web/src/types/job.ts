export type JobStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'failed';
export type UrlStatus = 'pending' | 'in_progress' | 'success' | 'error' | 'cancelled';

export interface JobStatistics {
  successful: number;
  failed: number;
}

export interface JobSummary {
  id: string;
  createdAt: string;
  status: JobStatus;
  totalUrls: number;
  statistics: JobStatistics;
}

export interface UrlCheckResult {
  url: string;
  status: UrlStatus;
  httpStatus: number | null;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface JobDetail extends JobSummary {
  urls: UrlCheckResult[];
}

export interface CreateJobResponse {
  jobId: string;
}

export const TERMINAL_JOB_STATUSES: ReadonlySet<JobStatus> = new Set([
  'completed',
  'cancelled',
  'failed',
]);

export const TERMINAL_URL_STATUSES: ReadonlySet<UrlStatus> = new Set([
  'success',
  'error',
  'cancelled',
]);
