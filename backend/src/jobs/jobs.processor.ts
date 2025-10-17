import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Worker, Job } from 'bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job as JobEntity } from './entities/job.entity';
import { JobSchedule } from './entities/job-schedule.entity';
import { JobLog } from './entities/job-log.entity';
import { redisConnection } from '../redis-connection';

@Injectable()
export class JobsProcessor implements OnModuleInit {
  private readonly logger = new Logger(JobsProcessor.name);

  constructor(
    @InjectRepository(JobEntity)
    private readonly jobRepository: Repository<JobEntity>,
    @InjectRepository(JobLog)
    private readonly jobLogRepository: Repository<JobLog>,
    @InjectRepository(JobSchedule)
    private readonly jobScheduleRepository: Repository<JobSchedule>,
  ) {}

  async onModuleInit() {
    new Worker(
      'job-queue',
      async (job: Job) => {
        await this.handleJob(job);
      },
      { connection: redisConnection },
    );

    this.logger.log('Worker BullMQ đã khởi động và lắng nghe hàng đợi "job-queue"');
  }

  private async handleJob(job: Job): Promise<void> {
    const jobSchedule = await this.jobScheduleRepository.findOne({
      where: { job_id: job.data.job_id },
    });

    if (!jobSchedule) {
      this.logger.warn(`Không tìm thấy JobSchedule cho job gốc ${job.data.job_id}, vẫn chạy job.`);
    }

    const jobLog = this.jobLogRepository.create({
      job_id: jobSchedule?.job_id,
      status: 'running',
      started_at: new Date(),
    });
    await this.jobLogRepository.save(jobLog);

    try {
      this.logger.log(`[JOB-START] Đang xử lý job: ${job.name}`);

      if (jobSchedule) await this.jobRepository.update(jobSchedule.job_id, { status: 'running' });

      switch (job.name) {
        case 'generate-report-task':
          await this.handleGenerateReport(job);
          break;
        case 'send-email-task':
          await this.handleSendEmail(job);
          break;
        case 'backup-server-task':
          await this.handleBackupServer(job);
          break;
        default:
          this.logger.warn(`Không tìm thấy tác vụ xử lý cho job: ${job.name}`);
      }

      if (jobSchedule) await this.jobRepository.update(jobSchedule.job_id, { status: 'success' });
      await this.jobLogRepository.update(jobLog.id, {
        status: 'success',
        completed_at: new Date(),
      });

      this.logger.log(`[JOB-SUCCESS] Job ${job.name} hoàn thành.`);
      if (jobSchedule) {
        await this.jobRepository.update(jobSchedule.job_id, { status: 'pending' });
        this.logger.log(`[JOB-REPEATED] Job ID: ${jobSchedule.job_id} đã được đặt lại trạng thái pending.`);
      }
    } catch (error) {
      if (jobSchedule)
        await this.jobRepository.update(jobSchedule.job_id, { status: 'failed' });
      await this.jobLogRepository.update(jobLog.id, {
        status: 'failed',
        message: error.message,
        completed_at: new Date(),
      });
      this.logger.error(`[JOB-FAILED] Job ${job.name} thất bại. Lỗi: ${error.message}`);
    }
  }

  private async handleSendEmail(job: Job) {
    this.logger.log(`Xử lý gửi email cho job ID: ${job.data.job_id}`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }

  private async handleGenerateReport(job: Job) {
    this.logger.log(`Mô phỏng tạo báo cáo cho job ID: ${job.data.job_id}`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  private async handleBackupServer(job: Job) {
    this.logger.log(`Mô phỏng sao lưu server cho job ID: ${job.data.job_id}`);
    await new Promise((resolve) => setTimeout(resolve, 10000));
  }
}
