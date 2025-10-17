// src/jobs/entities/job-log.entity.ts
import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Job } from './job.entity';

@Entity('job_logs')
export class JobLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @Column({ type: 'uuid' })
  job_id: string;
  @ManyToOne(() => Job)
  @JoinColumn({ name: 'job_id' })
  job: Job;
  @Column({ type: 'varchar' })
  status: 'running' | 'success' | 'failed';
  @Column({ type: 'text', nullable: true })
  message: string;
  @Column({ type: 'timestamp' })
  started_at: Date;
  @Column({ type: 'timestamp', nullable: true })
  completed_at: Date;
}