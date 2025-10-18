import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq'; 

import { JobService } from './jobs.service';
import { JobController } from './jobs.controller';
import { JobProcessor } from './jobs.processor';
import { Job } from './entities/job.entity';
import { JobSchedule } from './entities/job-schedule.entity';
import { JobLog } from './entities/job-log.entity';

export const JOB_QUEUE_NAME = 'scheduler_queue';

@Module({
  imports: [
    TypeOrmModule.forFeature([Job, JobSchedule, JobLog]),
    BullModule.registerQueue({
      connection: {
        host: '127.0.0.1',
        port: 6379,
      },
    }),
  ],
  controllers: [JobController],
  providers: [JobService, JobProcessor],
  exports: [TypeOrmModule, BullModule],
})
export class JobsModule {}