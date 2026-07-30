import type { CreateJobResponse, JobDetail, JobSummary } from '../types/job';

interface ApiErrorPayload {
  message?: string | string[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let payload: ApiErrorPayload | null = null;
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      // The fallback below is intentionally used for non-JSON failures.
    }

    const message = Array.isArray(payload?.message)
      ? payload.message.join('. ')
      : (payload?.message ?? `HTTP ${response.status}`);
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export const jobsApi = {
  create(urls: string[]): Promise<CreateJobResponse> {
    return request<CreateJobResponse>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify({ urls }),
    });
  },

  list(signal?: AbortSignal): Promise<JobSummary[]> {
    return request<JobSummary[]>('/api/jobs', { signal });
  },

  get(jobId: string, signal?: AbortSignal): Promise<JobDetail> {
    return request<JobDetail>(`/api/jobs/${encodeURIComponent(jobId)}`, { signal });
  },

  cancel(jobId: string): Promise<JobDetail> {
    return request<JobDetail>(`/api/jobs/${encodeURIComponent(jobId)}`, {
      method: 'DELETE',
    });
  },
};
