// src/jobs/entities/job-schedule.entity.ts
import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Job } from './job.entity';

@Entity()
export class JobSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string; // ID riêng của JobSchedule

  @Column({ type: 'uuid' })
  job_id: string; // Khóa ngoại tới bảng jobs

  @ManyToOne(() => Job)
  @JoinColumn({ name: 'job_id' })
  job: Job;

  @Column({ type: 'varchar', nullable: true })
  bull_job_id?: string;

  @Column({ type: 'text', nullable: true })
  repeat_key: string | null; 

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  created_at: Date;
}
