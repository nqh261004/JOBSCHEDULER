// src/jobs/jobs.controller.ts
import { Controller, Post, Get, Body, Logger, Res, HttpStatus, Param, Patch, Delete } from '@nestjs/common';
import { JobsService } from './jobs.service';
import type { Response } from 'express';

@Controller('jobs')
export class JobsController {
  private readonly logger = new Logger(JobsController.name);

  constructor(private readonly jobsService: JobsService) {}

  @Post()
  async createJob(@Body() jobData: any, @Res() res: Response) {
    try {
      const newJob = await this.jobsService.createJob(jobData);
      return res.status(HttpStatus.CREATED).json({
        message: 'Job created successfully',
        job: newJob,
      });
    } catch (error) {
      this.logger.error('Failed to create job:', error.message);
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'Failed to create job',
        error: error.message,
      });
    }
  }

  @Delete(':id')
async deleteJob(@Param('id') jobId: string, @Res() res: Response) {
    try {
        await this.jobsService.deleteJob(jobId);
        return res.status(HttpStatus.OK).json({
            message: `Job with ID ${jobId} deleted successfully from DB and Queue.`,
        });
    } catch (error) {
        // Sử dụng HttpStatus tương ứng với lỗi ném ra từ Service
        const status = error.message.includes('not found') ? HttpStatus.NOT_FOUND : HttpStatus.INTERNAL_SERVER_ERROR;
        this.logger.error(`Failed to delete job ID ${jobId}:`, error.message);
        
        return res.status(status).json({
            message: `Failed to delete job ID ${jobId}`,
            error: error.message,
        });
    }
}

}