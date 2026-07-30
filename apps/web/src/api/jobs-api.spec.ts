import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, jobsApi } from './jobs-api';

function response(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(payload),
  } as unknown as Response;
}

describe('jobsApi', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('serializes a create request and returns its jobId', async () => {
    fetchMock.mockResolvedValue(response({ jobId: 'new-job' }, 201));

    const result = await jobsApi.create(['https://example.com']);

    expect(result).toEqual({ jobId: 'new-job' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/jobs',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ urls: ['https://example.com'] }),
        headers: { 'content-type': 'application/json' },
      }),
    );
  });

  it('passes the abort signal and safely encodes a job ID', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValue(
      response({
        id: 'job/with space',
        urls: [],
      }),
    );

    await jobsApi.get('job/with space', controller.signal);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/jobs/job%2Fwith%20space',
      expect.objectContaining({ signal: controller.signal }),
    );
  });

  it('normalizes an array of API validation messages', async () => {
    fetchMock.mockResolvedValue(
      response({ message: ['urls must be an array', 'urls should not be empty'] }, 400),
    );

    const request = jobsApi.create([]);
    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'urls must be an array. urls should not be empty',
    });
  });

  it('falls back to the HTTP status for a non-JSON failure', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      json: vi.fn().mockRejectedValue(new SyntaxError('invalid JSON')),
    } as unknown as Response);

    const request = jobsApi.list();
    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({
      status: 503,
      message: 'HTTP 503',
    });
  });

  it('sends DELETE for cancellation', async () => {
    fetchMock.mockResolvedValue(response({ id: 'cancel-me', status: 'cancelled', urls: [] }));

    await jobsApi.cancel('cancel-me');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/jobs/cancel-me',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
