import { Module } from '@nestjs/common';
import { JobProcessor } from './job.processor';
import { JOB_PROCESSOR_OPTIONS, type JobProcessorOptions } from './job.types';
import { JobsController } from './jobs.controller';
import { JobsRepository } from './jobs.repository';
import { JobsService } from './jobs.service';
import { UrlCheckerService } from './url-checker.service';

function readNonNegativeInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

@Module({
  controllers: [JobsController],
  providers: [
    JobsRepository,
    UrlCheckerService,
    JobProcessor,
    JobsService,
    {
      provide: JOB_PROCESSOR_OPTIONS,
      useFactory: (): JobProcessorOptions => ({
        concurrency: 5,
        maxDelayMs: readNonNegativeInteger(process.env.URL_CHECK_DELAY_MAX_MS, 10_000),
      }),
    },
  ],
})
export class JobsModule {}
