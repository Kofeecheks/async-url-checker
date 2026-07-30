import { useEffect } from 'react';
import { useJobsStore } from '../store/jobs-store';
import { TERMINAL_JOB_STATUSES, type JobStatus } from '../types/job';

const POLLING_INTERVAL_MS = 1_000;

export function useJobPolling(jobId: string | null, status?: JobStatus, paused = false): void {
  const refreshJob = useJobsStore((state) => state.refreshJob);
  const isTerminal = status ? TERMINAL_JOB_STATUSES.has(status) : false;

  useEffect(() => {
    if (!jobId || isTerminal || paused) {
      return;
    }

    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    const poll = async (): Promise<void> => {
      controller = new AbortController();
      const detail = await refreshJob(jobId, controller.signal);

      if (!disposed && (!detail || !TERMINAL_JOB_STATUSES.has(detail.status))) {
        timer = setTimeout(() => {
          void poll();
        }, POLLING_INTERVAL_MS);
      }
    };

    void poll();

    return () => {
      disposed = true;
      controller?.abort();
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [isTerminal, jobId, paused, refreshJob]);
}
