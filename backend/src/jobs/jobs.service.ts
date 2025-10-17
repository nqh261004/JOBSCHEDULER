import { Injectable, Logger, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Job } from './entities/job.entity';
import { JobSchedule } from './entities/job-schedule.entity';
import { JobLog } from './entities/job-log.entity';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    @InjectRepository(Job)
    private readonly jobRepository: Repository<Job>,
    @InjectRepository(JobSchedule)
    private readonly jobScheduleRepository: Repository<JobSchedule>,
    @InjectRepository(JobLog)
    private readonly jobLogRepository: Repository<JobLog>,
    @InjectQueue('job-queue') private readonly jobQueue: Queue,
  ) {}

  async createJob(jobData: any): Promise<Job> {
    this.logger.log(`Tạo job mới với dữ liệu: ${JSON.stringify(jobData)}`);
    const jobName = jobData.task_name;

    const newJob = this.jobRepository.create({
      name: jobData.name,
      type: jobData.type,
      schedule_config: JSON.parse(JSON.stringify(jobData.schedule_config)),
      payload: JSON.parse(JSON.stringify(jobData.payload)),
      status: 'pending',
    });
    await this.jobRepository.save(newJob);

    const newSchedule = this.jobScheduleRepository.create({
      job_id: newJob.id,
    });
    await this.jobScheduleRepository.save(newSchedule);

    const jobOptions: any = { jobId: newJob.id };
    if (jobData.type === 'cron') {
      jobOptions['repeat'] = { cron: jobData.schedule_config.value };
    } else if (jobData.type === 'interval') {
      jobOptions['repeat'] = { every: jobData.schedule_config.value * 1000 };
    } else if (jobData.type === 'timeout') {
      jobOptions['delay'] = jobData.schedule_config.value;
    }

    const bullJob = await this.jobQueue.add(
      jobName,
      { job_id: newJob.id, payload: newJob.payload },
      jobOptions,
    );

    newSchedule.bull_job_id = bullJob.id as string;
    newSchedule.repeat_key = bullJob.opts.repeat?.key ?? null;
    await this.jobScheduleRepository.save(newSchedule);

    this.logger.log(
      `JobSchedule đã được tạo cho job ${newJob.id} với Bull ID ${bullJob.id}` +
        (newSchedule.repeat_key ? ` | repeat_key=${newSchedule.repeat_key}` : ''),
    );

    return newJob;
  }

  async deleteJob(jobId: string): Promise<{ deleted: boolean; message: string }> {
    const job = await this.jobRepository.findOne({ where: { id: jobId } });

    if (!job) 
      throw new NotFoundException(`Job with ID ${jobId} not found.`);

    // 1. HỦY LỊCH TRÌNH BULLMQ (SỬ DỤNG API MỚI)
    await this.cancelScheduledJobBullMQ(jobId);
    this.logger.log(`Lịch trình BullMQ và các job đang chờ cho Job ID ${jobId} đã được hủy.`);

    // 2. XÓA BẢN GHI DB (CHUYỂN JOB LOGIC LÊN ĐẦU)
    
    // Đặt trạng thái 'cancelled' trước khi xóa hẳn (Dù Job sẽ bị xóa, nhưng đây là một bước quản lý trạng thái tốt)
    await this.jobRepository.update(jobId, { status: 'cancelled' });
    
    // THỰC HIỆN XÓA TỪNG BƯỚC VÀ XỬ LÝ LỖI
    try {
        // Xóa Log và Schedule trước để tránh lỗi khóa ngoại
        await this.jobLogRepository.delete({ job_id: jobId });
        await this.jobScheduleRepository.delete({ job_id: jobId });
        
        // Xóa Job chính (Lệnh này thường gặp lỗi do Worker Lock)
        const result = await this.jobRepository.delete(jobId);

        // THAY ĐỔI: Nếu affected == 0, ta bỏ qua lỗi nếu lệnh BullMQ đã thành công.
        if (result.affected === 0) {
            this.logger.warn(`TypeORM báo cáo affected: 0 cho Job ${jobId}. Có thể do Worker Lock. Xác nhận đã xóa...`);
        }

    } catch (e) {
        // Bắt lỗi nếu TypeORM không thể xóa do lock
        this.logger.error(`Lỗi DB khi cố gắng xóa Job ${jobId}: ${e.message}`);
        // Ta vẫn cố gắng tiếp tục kiểm tra lại sự tồn tại của Job
    }

    // 3. KIỂM TRA LẠI SỰ TỒN TẠI TRONG DB (Xác nhận cuối cùng)
    const jobCheck = await this.jobRepository.findOne({ where: { id: jobId } });

    if (jobCheck) {
         // Nếu Job vẫn tồn tại sau tất cả các bước, đó là lỗi nghiêm trọng
         throw new InternalServerErrorException(`Failed to fully remove Job ID ${jobId} from DB.`);
    }
    
    return { deleted: true, message: `Job ${jobId} và toàn bộ lịch, log liên quan đã bị xóa.` };
}

  private async cancelScheduledJobBullMQ(jobId: string): Promise<void> {
    // 1. Lấy tất cả các bản ghi JobSchedule liên quan để tìm repeat_key
    const job = await this.jobRepository.findOne({ where: { id: jobId } });
    if (!job) throw new NotFoundException(`Job with ID ${jobId} not found.`);

    // Xây dựng lại repeatOptions CHÍNH XÁC
    if (job.type === 'cron' || job.type === 'interval') {
        let repeatOptions: any = {};
        
        if (job.type === 'cron') {
            repeatOptions.cron = job.schedule_config.value; 
        } else if (job.type === 'interval') {
            repeatOptions.every = job.schedule_config.value; 
        }

        try {
            // SỬ DỤNG CÚ PHÁP API MỚI: removeRepeatable(name, repeatOptions, jobId)
            await this.jobQueue.removeRepeatable(
                job.task_name,          // 1. Tên Job
                repeatOptions,          // 2. Tùy chọn lặp lại (phải khớp)
                jobId                   // 3. ID Job (UUID)
            );
            this.logger.log(`Đã gửi lệnh hủy lịch trình BullMQ mới cho Job ID ${jobId}`);
        } catch (e) {
             this.logger.error(`[BullMQ HỦY LỖI] Job ID ${jobId}: ${e.message}.`);
        }
    

    }
    
    // --- 2. XÓA CÁC INSTANCE ĐANG CHỜ/DELAYED/ACTIVE (Để ngăn Job chạy lại ngay lập tức) ---
    const statesToClean = ['waiting', 'delayed', 'active', 'prioritized'];
    
    for (const state of statesToClean) {
        const jobsInState = await this.jobQueue.getJobs([state as any]); 
        for (const job of jobsInState) {
            if (job.data.job_id === jobId) {
                try {
                    // Tránh xóa Job lặp lại
                    if (!job.repeatJobKey) { 
                        await job.remove();
                        this.logger.debug(`Đã xóa Job One-Time instance ID ${job.id} khỏi trạng thái ${state}.`);
                    }
                } catch (e) {
                    this.logger.warn(`Không thể xóa Job ID ${job.id} khỏi trạng thái ${state}.`);
                }
            }
        }
    }
}
}
