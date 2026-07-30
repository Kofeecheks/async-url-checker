import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { JOB_PROCESSOR_OPTIONS } from '../src/jobs/job.types';
import type { HeadCheckOutcome, JobDetail } from '../src/jobs/job.types';
import { UrlCheckerService } from '../src/jobs/url-checker.service';

describe('Jobs API (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const checker = {
      async check(url: string): Promise<HeadCheckOutcome> {
        await new Promise<void>((resolve) => setTimeout(resolve, 5));
        return url.includes('missing')
          ? { status: 'error', httpStatus: 404, error: 'HTTP 404 Not Found' }
          : { status: 'success', httpStatus: 200, error: null };
      },
    };
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(UrlCheckerService)
      .useValue(checker)
      .overrideProvider(JOB_PROCESSOR_OPTIONS)
      .useValue({ concurrency: 5, maxDelayMs: 0 })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates, processes, lists, and returns details for a job', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/api/jobs')
      .send({
        urls: ['https://example.com', 'https://example.com/missing'],
      })
      .expect(201);
    const jobId = createResponse.body.jobId as string;

    assert.match(jobId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

    const detail = await waitForTerminalJob(jobId);
    assert.equal(detail.id, jobId);
    assert.equal(detail.status, 'completed');
    assert.equal(detail.totalUrls, 2);
    assert.deepEqual(detail.statistics, { successful: 1, failed: 1 });
    assert.deepEqual(
      detail.urls.map(({ url, status, httpStatus, error }) => ({
        url,
        status,
        httpStatus,
        error,
      })),
      [
        {
          url: 'https://example.com',
          status: 'success',
          httpStatus: 200,
          error: null,
        },
        {
          url: 'https://example.com/missing',
          status: 'error',
          httpStatus: 404,
          error: 'HTTP 404 Not Found',
        },
      ],
    );
    assert.equal(typeof detail.urls[0]?.startedAt, 'string');
    assert.equal(typeof detail.urls[0]?.finishedAt, 'string');
    assert.equal(typeof detail.urls[0]?.durationMs, 'number');

    const listResponse = await request(app.getHttpServer()).get('/api/jobs').expect(200);
    const list = listResponse.body as JobDetail[];
    assert.equal(list.length, 1);
    assert.equal(list[0]?.id, jobId);
    assert.equal(list[0]?.status, 'completed');
    assert.deepEqual(list[0]?.statistics, { successful: 1, failed: 1 });
  });

  const invalidPayloads = [
    { payload: { urls: [] }, scenario: 'empty URL list' },
    { payload: { urls: ['ftp://example.com'] }, scenario: 'unsupported protocol' },
    { payload: { urls: ['not-a-url'] }, scenario: 'malformed URL' },
    {
      payload: { urls: ['https://example.com'], extra: true },
      scenario: 'unknown property',
    },
  ];

  for (const { payload, scenario } of invalidPayloads) {
    it(`rejects ${scenario}`, async () => {
      await request(app.getHttpServer()).post('/api/jobs').send(payload).expect(400);
    });
  }

  it('returns 404 for an unknown job', async () => {
    await request(app.getHttpServer()).get('/api/jobs/unknown').expect(404);
    await request(app.getHttpServer()).delete('/api/jobs/unknown').expect(404);
  });

  it('cancels a job and prevents queued URLs from starting', async () => {
    const urls = Array.from({ length: 20 }, (_, index) => `https://example.com/${index}`);
    const createResponse = await request(app.getHttpServer())
      .post('/api/jobs')
      .send({ urls })
      .expect(201);

    const cancelResponse = await request(app.getHttpServer())
      .delete(`/api/jobs/${createResponse.body.jobId as string}`)
      .expect(200);
    const cancelledJob = cancelResponse.body as JobDetail;

    assert.equal(cancelledJob.status, 'cancelled');
    assert.ok(cancelledJob.urls.some((item) => item.status === 'cancelled'));
  });

  async function waitForTerminalJob(jobId: string): Promise<JobDetail> {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const response = await request(app.getHttpServer()).get(`/api/jobs/${jobId}`).expect(200);
      const detail = response.body as JobDetail;
      if (['completed', 'cancelled', 'failed'].includes(detail.status)) {
        return detail;
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
    }
    throw new Error(`Job ${jobId} did not reach a terminal state`);
  }
});
