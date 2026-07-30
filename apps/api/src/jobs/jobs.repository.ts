import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  HeadCheckOutcome,
  JobDetail,
  JobRecord,
  JobSummary,
  UrlCheckRecord,
} from './job.types';

@Injectable()
export class JobsRepository {
  private readonly jobs = new Map<string, JobRecord>();

  create(urls: string[]): JobRecord {
    const job: JobRecord = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      status: 'pending',
      urls: urls.map((url) => ({
        url,
        status: 'pending',
        httpStatus: null,
        error: null,
        startedAt: null,
        finishedAt: null,
        durationMs: null,
      })),
    };

    this.jobs.set(job.id, job);
    return job;
  }

  getRecordOrThrow(id: string): JobRecord {
    const job = this.jobs.get(id);
    if (!job) {
      throw new NotFoundException(`Job "${id}" was not found`);
    }
    return job;
  }

  list(): JobSummary[] {
    return [...this.jobs.values()]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map((job) => this.toSummary(job));
  }

  getDetail(id: string): JobDetail {
    const job = this.getRecordOrThrow(id);
    return {
      ...this.toSummary(job),
      urls: job.urls.map((item) => ({ ...item })),
    };
  }

  markInProgress(id: string): boolean {
    const job = this.getRecordOrThrow(id);
    if (job.status !== 'pending') {
      return false;
    }
    job.status = 'in_progress';
    return true;
  }

  claimNext(id: string): UrlCheckRecord | null {
    const job = this.getRecordOrThrow(id);
    if (job.status !== 'in_progress') {
      return null;
    }

    const item = job.urls.find((candidate) => candidate.status === 'pending');
    if (!item) {
      return null;
    }

    item.status = 'in_progress';
    item.startedAt = new Date().toISOString();
    return item;
  }

  completeItem(id: string, item: UrlCheckRecord, outcome: HeadCheckOutcome): void {
    const job = this.getRecordOrThrow(id);
    if (!job.urls.includes(item) || item.status !== 'in_progress' || !item.startedAt) {
      return;
    }

    const finishedAt = new Date();
    item.status = outcome.status;
    item.httpStatus = outcome.httpStatus;
    item.error = outcome.error;
    item.finishedAt = finishedAt.toISOString();
    item.durationMs = Math.max(0, finishedAt.getTime() - Date.parse(item.startedAt));
  }

  markCompleted(id: string): void {
    const job = this.getRecordOrThrow(id);
    if (
      job.status === 'in_progress' &&
      job.urls.every((item) => item.status === 'success' || item.status === 'error')
    ) {
      job.status = 'completed';
    }
  }

  cancel(id: string): JobDetail {
    const job = this.getRecordOrThrow(id);
    if (job.status !== 'pending' && job.status !== 'in_progress') {
      return this.getDetail(id);
    }

    const cancelledAt = new Date().toISOString();
    job.status = 'cancelled';
    for (const item of job.urls) {
      if (item.status === 'pending' || item.status === 'in_progress') {
        item.status = 'cancelled';
        item.finishedAt = cancelledAt;
        item.durationMs = item.startedAt
          ? Math.max(0, Date.parse(cancelledAt) - Date.parse(item.startedAt))
          : null;
      }
    }

    return this.getDetail(id);
  }

  fail(id: string, error: unknown): void {
    const job = this.getRecordOrThrow(id);
    if (job.status === 'cancelled' || job.status === 'completed') {
      return;
    }

    const message = error instanceof Error ? error.message : 'Unexpected processing error';
    const finishedAt = new Date().toISOString();
    job.status = 'failed';

    for (const item of job.urls) {
      if (item.status === 'pending' || item.status === 'in_progress') {
        item.status = 'error';
        item.error = message;
        item.finishedAt = finishedAt;
        item.durationMs = item.startedAt
          ? Math.max(0, Date.parse(finishedAt) - Date.parse(item.startedAt))
          : null;
      }
    }
  }

  private toSummary(job: JobRecord): JobSummary {
    return {
      id: job.id,
      createdAt: job.createdAt,
      status: job.status,
      totalUrls: job.urls.length,
      statistics: {
        successful: job.urls.filter((item) => item.status === 'success').length,
        failed: job.urls.filter((item) => item.status === 'error').length,
      },
    };
  }
}
