// src/jobs/jobs.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { JobsService } from './jobs.service';
import { JobsController } from './jobs.controller';
import { JobsProcessor } from './jobs.processor';
import { Job } from './entities/job.entity';
import { JobSchedule } from './entities/job-schedule.entity';
import { JobLog } from './entities/job-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Job, JobSchedule, JobLog]),
    BullModule.registerQueue({
      name: 'job-queue',
      connection: {
        host: '127.0.0.1',
        port: 6379,
      },
    }),
  ],
  controllers: [JobsController],
  providers: [JobsService, JobsProcessor], 
})
export class JobsModule {}