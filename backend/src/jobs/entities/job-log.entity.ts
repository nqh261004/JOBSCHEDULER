import { 
  Entity, 
  Column, 
  PrimaryGeneratedColumn, 
  CreateDateColumn, 
  ManyToOne, 
  JoinColumn 
} from 'typeorm';
import { JobSchedule } from './job-schedule.entity'; 

export enum LogLevel {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
}

@Entity('job_logs')
export class JobLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  scheduleId: number; 

  @ManyToOne(() => JobSchedule, schedule => schedule.logs, {
        onDelete: 'CASCADE', 
    })
  @JoinColumn({ name: 'scheduleId' })
  schedule: JobSchedule;

  @Column({ type: 'enum', enum: LogLevel })
  level: LogLevel;

  @Column('text')
  message: string;

  @CreateDateColumn()
  timestamp: Date;
}