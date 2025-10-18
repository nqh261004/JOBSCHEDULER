import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { isValidCron } from 'cron-validator';
import { Job, JobType } from './entities/job.entity';
import { JobStatus } from './entities/job-status.enum';
import { JobSchedule } from './entities/job-schedule.entity';
import { JobLog, LogLevel } from './entities/job-log.entity';
import { CreateJobDto } from './dto/create-job.dto';

@Injectable()
export class JobService {
    private readonly logger = new Logger(JobService.name);

    constructor(
        @InjectRepository(Job) private jobsRepository: Repository<Job>,
        @InjectRepository(JobSchedule) private jobsScheduleRepository: Repository<JobSchedule>,
        @InjectRepository(JobLog) private jobsLogRepository: Repository<JobLog>,
        @InjectQueue('default') private jobQueue: Queue,
    ) {}

    // --------------------------------------------------
    // HÀM HỖ TRỢ CHUNG 
    // --------------------------------------------------
    async findOne(id: number): Promise<Job> {
        const job = await this.jobsRepository.findOneBy({ id });
        if (!job) throw new BadRequestException('Job not found');
        return job;
    }

    async createLog(scheduleId: number, level: LogLevel, message: string): Promise<void> {
        const jobLog = this.jobsLogRepository.create({ scheduleId, level, message });
        await this.jobsLogRepository.save(jobLog);
    }

    async updateJobScheduleStatus(id: number, status: JobStatus): Promise<void> {
        const updateData: any = { status };
        if (status === JobStatus.COMPLETED || status === JobStatus.FAILED) {
            const jobSchedule = await this.jobsScheduleRepository.findOneBy({ id });
            if (jobSchedule) {
                const endTime = new Date();
                updateData.endTime = endTime;
                const startTime = jobSchedule.startTime.getTime();
                updateData.durationMs = endTime.getTime() - startTime;
            }
        }
        await this.jobsScheduleRepository.update(id, updateData);
    }


    // --------------------------------------------------
    // SCHEDULER LOGIC
    // --------------------------------------------------
    async scheduleJob(job: Job): Promise<void> {
        const { id, name, type, cronExpression, intervalSeconds, payload } = job;
        
        const jobSchedule = this.jobsScheduleRepository.create({
            jobId: id,
            status: JobStatus.SCHEDULED,
            startTime: new Date(),
        });
        const savedSchedule = await this.jobsScheduleRepository.save(jobSchedule);

        const data = {
            jobId: id,
            jobScheduleId: savedSchedule.id,
            jobType: type,
            payload,
        };

        const uniqueJobName = `${name}::${id}`;
        const jobIdString = id.toString(); 

        if (type === JobType.CRON && cronExpression) {
            if (!isValidCron(cronExpression)) {
                throw new BadRequestException('Invalid cron expression');
            }
            await this.jobQueue.add(
                uniqueJobName, 
                data, 
                { 
                    repeat: { pattern: cronExpression }, 
                    jobId: jobIdString 
                }
            );
        } else if (type === JobType.INTERVAL && intervalSeconds) {
            await this.jobQueue.add(
                uniqueJobName,
                data, 
                { 
                    repeat: { every: intervalSeconds * 1000 }, 
                    jobId: jobIdString
                }
            );
        } else if (type === JobType.ONE_TIME) {
            await this.jobQueue.add(name, data); 
        } else {
            throw new BadRequestException(`Job type ${type} requires a schedule parameter.`);
        }
        
        await this.jobsRepository.update(id, { status: JobStatus.SCHEDULED });
        this.logger.log(`Job ID ${id} scheduled with unique name: '${uniqueJobName}'`);
    }

    // --------------------------------------------------
    // API CỐT LÕI (TẠO & XÓA)
    // --------------------------------------------------
    async create(createJobDto: CreateJobDto): Promise<Job> {
        const newJob = this.jobsRepository.create({ ...createJobDto, status: JobStatus.PENDING });
        const savedJob = await this.jobsRepository.save(newJob);
        await this.scheduleJob(savedJob); 
        return savedJob;
    }

    async delete(id: number): Promise<void> {
        const job = await this.findOne(id);

        const uniqueJobNameToFind = `${job.name}::${job.id}`;

        if (job.type === JobType.CRON || job.type === JobType.INTERVAL) {
            try {
                const repeatableJobs = await this.jobQueue.getRepeatableJobs();
                
                const jobToDelete = repeatableJobs.find(rJob => rJob.name === uniqueJobNameToFind);
                
                if (jobToDelete) {
                    const success = await this.jobQueue.removeRepeatableByKey(jobToDelete.key);
                    if (success) {
                        this.logger.log(`Successfully removed repeatable job with name '${uniqueJobNameToFind}' from BullMQ.`);
                    } else {
                        this.logger.warn(`Could not remove repeatable job with name '${uniqueJobNameToFind}' via key.`);
                    }
                } else {
                    this.logger.log(`Job with name '${uniqueJobNameToFind}' not found in BullMQ's repeatable set.`);
                }
            } catch (error) {
                this.logger.error(`Error removing job with name '${uniqueJobNameToFind}' from BullMQ:`, error.stack);
            }
        }

        const jobInstances = await this.jobQueue.getJobs(['wait', 'active', 'delayed'], 0, -1);
        const instanceIdsToRemove = jobInstances
            .filter(j => j.data.jobId === id)
            .filter(j => !j.id?.toString().startsWith('repeat:')) 
            .filter(j => !!j.id)
            .map(j => j.id as string);

        if (instanceIdsToRemove.length > 0) {
            await Promise.all(instanceIdsToRemove.map(jobId => this.jobQueue.remove(jobId as string)));
            this.logger.warn(`Job ID ${id}: Removed ${instanceIdsToRemove.length} waiting/active instances.`);
        }

        await this.jobsRepository.delete(id);
        this.logger.warn(`Job ID ${id} deleted from DB. (Final step)`);
    }

    async pauseJob(jobId: number): Promise<void> {
    const job = await this.findOne(jobId);
    if (job.status === JobStatus.PAUSED) return;

    // 1. TẠO LẠI TÊN JOB DUY NHẤT VÀ TÌM KIẾM
    const uniqueJobNameToFind = `${job.name}::${job.id}`;

    if (job.type === JobType.CRON || job.type === JobType.INTERVAL) {
        try {
            // Lấy danh sách các Job lặp lại đang hoạt động
            const repeatableJobs = await this.jobQueue.getRepeatableJobs();
            
            // Tìm Job cần hủy (giống logic Delete)
            const jobToPause = repeatableJobs.find(rJob => rJob.name === uniqueJobNameToFind);
            
            if (jobToPause) {
                // SỬ DỤNG KHÓA CHÍNH XÁC ĐỂ HỦY LỊCH TRÌNH
                await this.jobQueue.removeRepeatableByKey(jobToPause.key);
                this.logger.log(`✅ Job ID ${jobId} schedule removed from BullMQ for pause.`);
            }
        } catch (error) {
            this.logger.error(`Error during pause cleanup for ID ${jobId}:`, error.stack);
            // Ghi lỗi nhưng vẫn tiếp tục để cập nhật trạng thái DB
        }
    }

    // 2. CẬP NHẬT TRẠNG THÁI DB thành PAUSED
    await this.jobsRepository.update(jobId, { status: JobStatus.PAUSED });
    this.logger.warn(`Job ID ${jobId} paused.`);
    }

    async resumeJob(jobId: number): Promise<void> {
    const job = await this.findOne(jobId);
    if (job.status !== JobStatus.PAUSED) return;

    // 1. Tái tạo lại Job vào Scheduler/Queue
    // Hàm scheduleJob sẽ tạo Job lặp lại mới và cập nhật trạng thái DB thành SCHEDULED
    await this.scheduleJob(job); 
    
    this.logger.warn(`Job ID ${jobId} resumed.`);
}
}