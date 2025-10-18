import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Job as BullJob } from 'bullmq';
import { JobService } from './jobs.service'; 
import { JobStatus } from './entities/job-status.enum';
import { LogLevel } from './entities/job-log.entity';

enum TaskType {
    EMAIL = 'EMAIL',
    BACKUP = 'BACKUP_DB',
    REPORT = 'REPORT',
}

@Processor('default')
@Injectable()
export class JobProcessor extends WorkerHost {
    private readonly logger = new Logger(JobProcessor.name);

    constructor(private readonly jobService: JobService) {
        super();
    }

async process(job: BullJob<any, any, string>): Promise<any> {
    const { data } = job;
    const { jobScheduleId, payload } = data;
    const taskType = payload?.taskType || 'UNKNOWN'; // Lấy loại tác vụ
    
    // Tách tên nghiệp vụ gốc (ví dụ: 'Test Xóa Triệt để' từ 'Test Xóa Triệt để::12')
    const businessName = job.name.split('::')[0]; 

    this.logger.log(`[START] Job ID: ${data.jobId} (Name: ${job.name}, Task: ${taskType})`);

    try {
        // BƯỚC 1: Cập nhật trạng thái và Ghi Log BẮT ĐẦU
        await this.jobService.updateJobScheduleStatus(jobScheduleId, JobStatus.RUNNING);
        await this.jobService.createLog(jobScheduleId, LogLevel.INFO, `Task ${businessName} started execution.`); 

        let duration = 0;
        let logMessage = '';

        // BƯỚC 2: PHÂN LOẠI VÀ THỰC HIỆN TÁC VỤ TƯỢNG TRƯNG
        switch (taskType) {
            case TaskType.EMAIL:
                logMessage = `Sending critical email to list A.`;
                duration = 3500;
                break;
            case TaskType.BACKUP:
                logMessage = `Performing full database backup to S3 storage.`;
                duration = 5000;
                break;
            case TaskType.REPORT:
                logMessage = `Compiling Q4 sales report and distributing to managers.`;
                duration = 4000;
                break;
            default:
                logMessage = `Unknown task. Skipping core logic.`;
                duration = 1000;
        }

        // <--- BỔ SUNG: IN RA CONSOLE VÀ GHI LOG HÀNH ĐỘNG CỤ THỂ ---
        
        // In ra Console (để bạn thấy ngay lập tức)
        this.logger.log(`[ACTION] Task: ${logMessage}`); 
        
        // Ghi Log Hành động Nghiệp vụ vào DB
        await this.jobService.createLog(jobScheduleId, LogLevel.INFO, `[Action]: ${logMessage}`);
        
        // -------------------------------------------------------------
        
        // BƯỚC 3: MÔ PHỎNG VÀ KẾT THÚC
        await new Promise(resolve => setTimeout(resolve, duration)); 
        
        // Ghi Log Hoàn thành và Cập nhật trạng thái
        await this.jobService.createLog(jobScheduleId, LogLevel.INFO, `Task completed successfully in ${duration}ms.`); 
        await this.jobService.updateJobScheduleStatus(jobScheduleId, JobStatus.COMPLETED);

        this.logger.log(`[DONE] Job completed successfully.`);
        return { success: true, task: taskType };
    } catch (error) {
        // Xử lý lỗi
        await this.jobService.createLog(jobScheduleId, LogLevel.ERROR, `Task failed: ${error.message}`); 
        await this.jobService.updateJobScheduleStatus(jobScheduleId, JobStatus.FAILED);
        this.logger.error(`[FAIL] Job failed.`, error.stack);
        throw error;
    }
}
}