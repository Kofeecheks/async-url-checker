import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jobsApi } from '../api/jobs-api';
import type { JobDetail } from '../types/job';
import { useJobsStore } from './jobs-store';

function detail(id: string, status: JobDetail['status'] = 'in_progress'): JobDetail {
  const urlStatus =
    status === 'completed'
      ? 'success'
      : status === 'cancelled'
        ? 'cancelled'
        : status === 'failed'
          ? 'error'
          : 'in_progress';
  return {
    id,
    createdAt: '2026-07-30T10:00:00.000Z',
    status,
    totalUrls: 1,
    statistics: { successful: status === 'completed' ? 1 : 0, failed: 0 },
    urls: [
      {
        url: `https://${id}.example`,
        status: urlStatus,
        httpStatus: status === 'completed' ? 200 : null,
        error: null,
        startedAt: '2026-07-30T10:00:00.000Z',
        finishedAt: status === 'completed' ? '2026-07-30T10:00:01.000Z' : null,
        durationMs: status === 'completed' ? 1_000 : null,
      },
    ],
  };
}

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
} {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolver) => {
    resolve = resolver;
  });
  return { promise, resolve };
}

describe('jobs store', () => {
  beforeEach(() => {
    useJobsStore.setState(useJobsStore.getInitialState(), true);
    vi.restoreAllMocks();
  });

  it('ignores a stale response after the active job changes', async () => {
    const firstResponse = deferred<JobDetail>();
    const secondResponse = deferred<JobDetail>();
    vi.spyOn(jobsApi, 'get').mockImplementation((jobId) =>
      jobId === 'first' ? firstResponse.promise : secondResponse.promise,
    );

    act(() => useJobsStore.getState().selectJob('first'));
    const firstRequest = useJobsStore.getState().refreshJob('first');
    act(() => useJobsStore.getState().selectJob('second'));
    const secondRequest = useJobsStore.getState().refreshJob('second');

    secondResponse.resolve(detail('second'));
    await secondRequest;
    firstResponse.resolve(detail('first'));
    await firstRequest;

    expect(useJobsStore.getState().activeJobId).toBe('second');
    expect(useJobsStore.getState().activeJob?.id).toBe('second');
  });

  it('selects the newest job after loading an initially empty store', async () => {
    vi.spyOn(jobsApi, 'list').mockResolvedValue([detail('newest')]);

    await useJobsStore.getState().fetchJobs();

    expect(useJobsStore.getState().activeJobId).toBe('newest');
    expect(useJobsStore.getState().jobs).toHaveLength(1);
  });

  it('exposes a list loading error without losing a stable loading state', async () => {
    vi.spyOn(jobsApi, 'list').mockRejectedValue(new Error('API недоступен'));

    await useJobsStore.getState().fetchJobs();

    expect(useJobsStore.getState().jobsLoading).toBe(false);
    expect(useJobsStore.getState().jobsError).toBe('API недоступен');
  });

  it('makes a created job active and refreshes the list', async () => {
    vi.spyOn(jobsApi, 'create').mockResolvedValue({ jobId: 'created' });
    vi.spyOn(jobsApi, 'list').mockResolvedValue([detail('created')]);

    const jobId = await useJobsStore.getState().createJob(['https://created.example']);

    expect(jobId).toBe('created');
    expect(useJobsStore.getState().activeJobId).toBe('created');
    expect(useJobsStore.getState().createLoading).toBe(false);
  });

  it('exposes a create error and leaves the current selection intact', async () => {
    vi.spyOn(jobsApi, 'create').mockRejectedValue(new Error('Неверный запрос'));
    useJobsStore.setState({ activeJobId: 'existing' });

    const jobId = await useJobsStore.getState().createJob(['https://example.com']);

    expect(jobId).toBeNull();
    expect(useJobsStore.getState().activeJobId).toBe('existing');
    expect(useJobsStore.getState().createLoading).toBe(false);
    expect(useJobsStore.getState().createError).toBe('Неверный запрос');
  });

  it('exposes a current detail loading error', async () => {
    vi.spyOn(jobsApi, 'get').mockRejectedValue(new Error('Задание не найдено'));
    useJobsStore.getState().selectJob('missing');

    const result = await useJobsStore.getState().refreshJob('missing');

    expect(result).toBeNull();
    expect(useJobsStore.getState().detailLoading).toBe(false);
    expect(useJobsStore.getState().detailError).toBe('Задание не найдено');
  });

  it('stores a successful cancellation in both detail and list state', async () => {
    const cancelled = detail('first', 'cancelled');
    vi.spyOn(jobsApi, 'cancel').mockResolvedValue(cancelled);
    useJobsStore.setState({
      activeJobId: 'first',
      activeJob: detail('first'),
      jobs: [detail('first')],
    });

    await useJobsStore.getState().cancelActiveJob();

    expect(useJobsStore.getState().activeJob?.status).toBe('cancelled');
    expect(useJobsStore.getState().jobs[0]?.status).toBe('cancelled');
    expect(useJobsStore.getState().cancelLoading).toBe(false);
  });

  it('does nothing when cancellation is requested without an active job', async () => {
    const cancelSpy = vi.spyOn(jobsApi, 'cancel');

    await useJobsStore.getState().cancelActiveJob();

    expect(cancelSpy).not.toHaveBeenCalled();
  });

  it('does not let a late cancellation response overwrite a newly selected job', async () => {
    const cancellation = deferred<JobDetail>();
    vi.spyOn(jobsApi, 'cancel').mockReturnValue(cancellation.promise);
    useJobsStore.setState({
      activeJobId: 'first',
      activeJob: detail('first'),
    });

    const cancellationRequest = useJobsStore.getState().cancelActiveJob();
    expect(useJobsStore.getState().cancelLoading).toBe(true);
    act(() => useJobsStore.getState().selectJob('second'));
    cancellation.resolve(detail('first', 'cancelled'));
    await cancellationRequest;

    expect(useJobsStore.getState().activeJobId).toBe('second');
    expect(useJobsStore.getState().activeJob).toBeNull();
    expect(useJobsStore.getState().cancelLoading).toBe(false);
  });
});
