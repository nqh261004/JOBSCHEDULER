import { 
  Entity, 
  Column, 
  PrimaryGeneratedColumn, 
  CreateDateColumn, 
  UpdateDateColumn, 
  OneToMany 
} from 'typeorm';
import { JobSchedule } from './job-schedule.entity'; 
import { JobStatus } from './job-status.enum';

export enum JobType {
  ONE_TIME = 'one-time',
  CRON = 'cron',
  INTERVAL = 'interval',
  BATCH = 'batch',
}

@Entity('jobs')
export class Job {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ type: 'enum', enum: JobType })
  type: JobType;

  @Column({ nullable: true })
  cronExpression: string;

  @Column({ type: 'integer', nullable: true })
  intervalSeconds: number;

  @Column({ type: 'enum', enum: JobStatus, default: JobStatus.PENDING })
  status: JobStatus; 

  @Column({ type: 'jsonb', nullable: true })
  payload: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => JobSchedule, schedule => schedule.job,{
    cascade: true,
  })
  schedules: JobSchedule[];
}