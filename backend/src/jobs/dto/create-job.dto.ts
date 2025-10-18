// backend/src/job/dto/create-job.dto.ts
import { IsNotEmpty, IsString, IsEnum, IsOptional, IsNumber, Min } from 'class-validator';
import { JobType } from '../entities/job.entity'; // Import JobType từ Entities

export class CreateJobDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEnum(JobType, { message: 'Type must be one of: one-time, cron, interval, batch' })
  type: JobType; // one-time, cron, interval, batch

  // Cron Expression (cần cho Job CRON)
  @IsOptional()
  @IsString()
  cronExpression?: string; 

  // Interval Seconds (cần cho Job INTERVAL)
  @IsOptional()
  @IsNumber()
  @Min(1)
  intervalSeconds?: number;

  // Payload (dữ liệu kèm theo job)
  @IsOptional()
  payload?: any;
}