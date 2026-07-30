import { Inject, Injectable, Logger } from '@nestjs/common';
import type { JobDetail, JobSummary } from './job.types';
import { JobProcessor } from './job.processor';
import { JobsRepository } from './jobs.repository';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    @Inject(JobsRepository) private readonly repository: JobsRepository,
    @Inject(JobProcessor) private readonly processor: JobProcessor,
  ) {}

  create(urls: string[]): { jobId: string } {
    const job = this.repository.create(urls);

    setImmediate(() => {
      void this.processor.process(job.id).catch((error: unknown) => {
        this.logger.error(`Job ${job.id} failed to start`, error);
        this.repository.fail(job.id, error);
      });
    });

    return { jobId: job.id };
  }

  list(): JobSummary[] {
    return this.repository.list();
  }

  get(id: string): JobDetail {
    return this.repository.getDetail(id);
  }

  cancel(id: string): JobDetail {
    return this.repository.cancel(id);
  }
}
