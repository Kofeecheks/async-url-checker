import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jobsApi } from '../api/jobs-api';
import { useJobsStore } from '../store/jobs-store';
import type { JobDetail } from '../types/job';
import { useJobPolling } from './use-job-polling';

describe('useJobPolling', () => {
  beforeEach(() => {
    useJobsStore.setState(useJobsStore.getInitialState(), true);
    vi.restoreAllMocks();
  });

  it('aborts an in-flight poll when the active job changes or unmounts', async () => {
    let capturedSignal: AbortSignal | undefined;
    let resolveRequest: ((value: JobDetail) => void) | undefined;
    vi.spyOn(jobsApi, 'get').mockImplementation((_jobId, signal) => {
      capturedSignal = signal;
      return new Promise<JobDetail>((resolve) => {
        resolveRequest = resolve;
      });
    });
    useJobsStore.getState().selectJob('first');

    const { unmount } = renderHook(() => useJobPolling('first', 'in_progress'));
    await waitFor(() => expect(jobsApi.get).toHaveBeenCalledOnce());
    unmount();

    expect(capturedSignal?.aborted).toBe(true);
    resolveRequest?.({
      id: 'first',
      createdAt: '2026-07-30T10:00:00.000Z',
      status: 'cancelled',
      totalUrls: 0,
      statistics: { successful: 0, failed: 0 },
      urls: [],
    });
  });

  it('does not poll a job that is already terminal', () => {
    const getSpy = vi.spyOn(jobsApi, 'get');

    renderHook(() => useJobPolling('finished', 'completed'));

    expect(getSpy).not.toHaveBeenCalled();
  });

  it('pauses polling while cancellation is in progress', () => {
    const getSpy = vi.spyOn(jobsApi, 'get');

    renderHook(() => useJobPolling('cancelling', 'in_progress', true));

    expect(getSpy).not.toHaveBeenCalled();
  });
});
