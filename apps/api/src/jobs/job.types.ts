export const JOB_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled', 'failed'] as const;

export const URL_STATUSES = ['pending', 'in_progress', 'success', 'error', 'cancelled'] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];
export type UrlStatus = (typeof URL_STATUSES)[number];

export interface UrlCheckRecord {
  url: string;
  status: UrlStatus;
  httpStatus: number | null;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface JobRecord {
  id: string;
  createdAt: string;
  status: JobStatus;
  urls: UrlCheckRecord[];
}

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

export interface JobDetail extends JobSummary {
  urls: UrlCheckRecord[];
}

export interface HeadCheckOutcome {
  status: 'success' | 'error';
  httpStatus: number | null;
  error: string | null;
}

export interface JobProcessorOptions {
  concurrency: number;
  maxDelayMs: number;
}

export const JOB_PROCESSOR_OPTIONS = Symbol('JOB_PROCESSOR_OPTIONS');
