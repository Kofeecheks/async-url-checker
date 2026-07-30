import { Inject, Injectable } from '@nestjs/common';
import { JOB_PROCESSOR_OPTIONS, type JobProcessorOptions, type UrlCheckRecord } from './job.types';
import { JobsRepository } from './jobs.repository';
import { UrlCheckerService } from './url-checker.service';

@Injectable()
export class JobProcessor {
  constructor(
    @Inject(JobsRepository) private readonly repository: JobsRepository,
    @Inject(UrlCheckerService) private readonly urlChecker: UrlCheckerService,
    @Inject(JOB_PROCESSOR_OPTIONS) private readonly options: JobProcessorOptions,
  ) {}

  async process(jobId: string): Promise<void> {
    if (!this.repository.markInProgress(jobId)) {
      return;
    }

    try {
      const job = this.repository.getRecordOrThrow(jobId);
      const workerCount = Math.min(this.options.concurrency, job.urls.length);
      await Promise.all(Array.from({ length: workerCount }, () => this.runWorker(jobId)));
      this.repository.markCompleted(jobId);
    } catch (error) {
      this.repository.fail(jobId, error);
    }
  }

  private async runWorker(jobId: string): Promise<void> {
    let item: UrlCheckRecord | null;
    while ((item = this.repository.claimNext(jobId))) {
      const outcome = await this.urlChecker.check(item.url);
      if (item.status !== 'in_progress') {
        continue;
      }
      await this.delay(this.randomDelay());
      this.repository.completeItem(jobId, item, outcome);
    }
  }

  private randomDelay(): number {
    return Math.floor(Math.random() * (this.options.maxDelayMs + 1));
  }

  private async delay(milliseconds: number): Promise<void> {
    if (milliseconds === 0) {
      return;
    }
    await new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
  }
}
