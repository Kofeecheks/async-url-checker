import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { HeadCheckOutcome } from './job.types';
import { JobProcessor } from './job.processor';
import { JobsRepository } from './jobs.repository';
import { UrlCheckerService } from './url-checker.service';

function successOutcome(): HeadCheckOutcome {
  return { status: 'success', httpStatus: 200, error: null };
}

describe('JobProcessor', () => {
  it('never runs more than five checks concurrently within one job', async (context) => {
    const repository = new JobsRepository();
    let activeChecks = 0;
    let peakChecks = 0;
    const check = context.mock.fn(async (): Promise<HeadCheckOutcome> => {
      activeChecks += 1;
      peakChecks = Math.max(peakChecks, activeChecks);
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
      activeChecks -= 1;
      return successOutcome();
    });
    const checker = { check } as unknown as UrlCheckerService;
    const processor = new JobProcessor(repository, checker, {
      concurrency: 5,
      maxDelayMs: 0,
    });
    const job = repository.create(
      Array.from({ length: 13 }, (_, index) => `https://example.com/${index}`),
    );

    await processor.process(job.id);

    const detail = repository.getDetail(job.id);
    assert.equal(peakChecks, 5);
    assert.equal(check.mock.callCount(), 13);
    assert.equal(detail.status, 'completed');
    assert.ok(detail.urls.every((item) => item.status === 'success'));
  });

  it('cancels every unfinished URL and discards late in-flight results', async (context) => {
    const repository = new JobsRepository();
    let releaseChecks: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      releaseChecks = resolve;
    });
    let startedChecks = 0;
    const check = context.mock.fn(async (): Promise<HeadCheckOutcome> => {
      startedChecks += 1;
      await gate;
      return successOutcome();
    });
    const checker = { check } as unknown as UrlCheckerService;
    const processor = new JobProcessor(repository, checker, {
      concurrency: 5,
      maxDelayMs: 0,
    });
    const job = repository.create(
      Array.from({ length: 12 }, (_, index) => `https://example.com/${index}`),
    );

    const processing = processor.process(job.id);
    while (startedChecks < 5) {
      await new Promise<void>((resolve) => setImmediate(resolve));
    }

    repository.cancel(job.id);
    assert.ok(releaseChecks);
    releaseChecks();
    await processing;

    const detail = repository.getDetail(job.id);
    assert.equal(detail.status, 'cancelled');
    assert.equal(detail.urls.filter((item) => item.status === 'success').length, 0);
    assert.equal(detail.urls.filter((item) => item.status === 'cancelled').length, 12);
    assert.ok(detail.urls.every((item) => item.finishedAt !== null));
    assert.equal(check.mock.callCount(), 5);
  });

  it('lets separate jobs use their own concurrency pools', async (context) => {
    const repository = new JobsRepository();
    let activeChecks = 0;
    let peakChecks = 0;
    const check = context.mock.fn(async (): Promise<HeadCheckOutcome> => {
      activeChecks += 1;
      peakChecks = Math.max(peakChecks, activeChecks);
      await new Promise<void>((resolve) => setTimeout(resolve, 5));
      activeChecks -= 1;
      return successOutcome();
    });
    const checker = { check } as unknown as UrlCheckerService;
    const processor = new JobProcessor(repository, checker, {
      concurrency: 5,
      maxDelayMs: 0,
    });
    const first = repository.create(
      Array.from({ length: 5 }, (_, index) => `https://first.example/${index}`),
    );
    const second = repository.create(
      Array.from({ length: 5 }, (_, index) => `https://second.example/${index}`),
    );

    await Promise.all([processor.process(first.id), processor.process(second.id)]);

    assert.equal(peakChecks, 10);
    assert.equal(repository.getDetail(first.id).status, 'completed');
    assert.equal(repository.getDetail(second.id).status, 'completed');
  });
});
