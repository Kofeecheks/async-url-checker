import { create } from 'zustand';
import { jobsApi } from '../api/jobs-api';
import type { JobDetail, JobSummary } from '../types/job';

interface JobsState {
  jobs: JobSummary[];
  activeJobId: string | null;
  activeJob: JobDetail | null;
  jobsLoading: boolean;
  createLoading: boolean;
  detailLoading: boolean;
  cancelLoading: boolean;
  jobsError: string | null;
  createError: string | null;
  detailError: string | null;
  fetchJobs: () => Promise<void>;
  createJob: (urls: string[]) => Promise<string | null>;
  selectJob: (jobId: string) => void;
  refreshJob: (jobId: string, signal?: AbortSignal) => Promise<JobDetail | null>;
  cancelActiveJob: () => Promise<void>;
  clearCreateError: () => void;
}

let detailRequestVersion = 0;

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : 'Произошла неизвестная ошибка';
}

function summaryFrom(detail: JobDetail): JobSummary {
  return {
    id: detail.id,
    createdAt: detail.createdAt,
    status: detail.status,
    totalUrls: detail.totalUrls,
    statistics: detail.statistics,
  };
}

function upsertSummary(jobs: JobSummary[], detail: JobDetail): JobSummary[] {
  const summary = summaryFrom(detail);
  const index = jobs.findIndex((job) => job.id === detail.id);
  if (index === -1) {
    return [summary, ...jobs];
  }

  return jobs.map((job) => (job.id === detail.id ? summary : job));
}

export const useJobsStore = create<JobsState>()((set, get) => ({
  jobs: [],
  activeJobId: null,
  activeJob: null,
  jobsLoading: false,
  createLoading: false,
  detailLoading: false,
  cancelLoading: false,
  jobsError: null,
  createError: null,
  detailError: null,

  fetchJobs: async () => {
    set({ jobsLoading: true, jobsError: null });
    try {
      const jobs = await jobsApi.list();
      set({ jobs, jobsLoading: false });

      if (!get().activeJobId && jobs[0]) {
        get().selectJob(jobs[0].id);
      }
    } catch (error) {
      set({ jobsLoading: false, jobsError: messageFrom(error) });
    }
  },

  createJob: async (urls) => {
    set({ createLoading: true, createError: null });
    try {
      const { jobId } = await jobsApi.create(urls);
      get().selectJob(jobId);
      set({ createLoading: false });
      await get().fetchJobs();
      return jobId;
    } catch (error) {
      set({ createLoading: false, createError: messageFrom(error) });
      return null;
    }
  },

  selectJob: (jobId) => {
    detailRequestVersion += 1;
    set({
      activeJobId: jobId,
      activeJob: null,
      detailLoading: true,
      cancelLoading: false,
      detailError: null,
    });
  },

  refreshJob: async (jobId, signal) => {
    if (get().activeJobId !== jobId || get().cancelLoading) {
      return null;
    }
    const requestVersion = ++detailRequestVersion;

    if (!get().activeJob || get().activeJob?.id !== jobId) {
      set({ detailLoading: true });
    }

    try {
      const detail = await jobsApi.get(jobId, signal);
      if (
        signal?.aborted ||
        requestVersion !== detailRequestVersion ||
        get().activeJobId !== jobId
      ) {
        return null;
      }

      set((state) => ({
        activeJob: detail,
        jobs: upsertSummary(state.jobs, detail),
        detailLoading: false,
        detailError: null,
      }));
      return detail;
    } catch (error) {
      if (
        signal?.aborted ||
        requestVersion !== detailRequestVersion ||
        get().activeJobId !== jobId
      ) {
        return null;
      }

      set({ detailLoading: false, detailError: messageFrom(error) });
      return null;
    }
  },

  cancelActiveJob: async () => {
    const jobId = get().activeJobId;
    if (!jobId) {
      return;
    }

    const requestVersion = ++detailRequestVersion;
    set({ cancelLoading: true, detailError: null });
    try {
      const detail = await jobsApi.cancel(jobId);
      if (requestVersion !== detailRequestVersion || get().activeJobId !== jobId) {
        return;
      }

      set((state) => ({
        activeJob: detail,
        jobs: upsertSummary(state.jobs, detail),
        cancelLoading: false,
      }));
    } catch (error) {
      if (requestVersion !== detailRequestVersion || get().activeJobId !== jobId) {
        return;
      }
      set({ cancelLoading: false, detailError: messageFrom(error) });
    }
  },

  clearCreateError: () => set({ createError: null }),
}));
