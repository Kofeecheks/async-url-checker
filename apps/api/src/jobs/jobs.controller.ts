import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { CreateJobDto } from './dto/create-job.dto';
import type { JobDetail, JobSummary } from './job.types';
import { JobsService } from './jobs.service';

@Controller('jobs')
export class JobsController {
  constructor(@Inject(JobsService) private readonly jobsService: JobsService) {}

  @Post()
  create(@Body() dto: CreateJobDto): { jobId: string } {
    return this.jobsService.create(dto.urls);
  }

  @Get()
  list(): JobSummary[] {
    return this.jobsService.list();
  }

  @Get(':id')
  get(@Param('id') id: string): JobDetail {
    return this.jobsService.get(id);
  }

  @Delete(':id')
  @HttpCode(200)
  cancel(@Param('id') id: string): JobDetail {
    return this.jobsService.cancel(id);
  }
}
