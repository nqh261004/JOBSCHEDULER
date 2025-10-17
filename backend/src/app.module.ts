// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { JobsModule } from './jobs/jobs.module';
import { Job } from './jobs/entities/job.entity';
import { JobSchedule } from './jobs/entities/job-schedule.entity';
import { JobLog } from './jobs/entities/job-log.entity';
import { redisConnection } from './redis-connection';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST!,
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USERNAME!,
      password: process.env.DB_PASSWORD!,
      database: process.env.DB_DATABASE!,
      entities: [Job, JobSchedule, JobLog],
      synchronize: true,
    }),
    BullModule.forRoot({
      connection: redisConnection,
    }),
    JobsModule,
  ],
})
export class AppModule {}