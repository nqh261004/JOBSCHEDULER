import { 
  Controller, Post, Body, Get, Param, Delete, Patch, 
  HttpCode, HttpStatus, ParseIntPipe 
} from '@nestjs/common';
import { JobService } from './jobs.service';
import { CreateJobDto } from './dto/create-job.dto';
import { Job } from './entities/job.entity';

@Controller('api/jobs')
export class JobController {
  constructor(private readonly jobService: JobService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createJobDto: CreateJobDto): Promise<Job> {
    return this.jobService.create(createJobDto);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Job> {
    return this.jobService.findOne(id);
  }
  
  @Patch(':id/pause')
  @HttpCode(HttpStatus.NO_CONTENT)
  async pause(@Param('id', ParseIntPipe) id: number) {
    await this.jobService.pauseJob(id);
  }

  @Patch(':id/resume')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resume(@Param('id', ParseIntPipe) id: number) {
    await this.jobService.resumeJob(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT) 
  async delete(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.jobService.delete(id);
  }
}