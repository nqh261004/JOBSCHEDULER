import { 
  Entity, 
  Column, 
  PrimaryGeneratedColumn, 
  CreateDateColumn, 
  ManyToOne, 
  JoinColumn, 
  OneToMany 
} from 'typeorm';
import { Job} from './job.entity';
import { JobLog } from './job-log.entity'; 
import { JobStatus } from './job-status.enum';

@Entity('job_schedules') 
export class JobSchedule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  jobId: number; 

  @ManyToOne(() => Job, job => job.schedules, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'jobId' })
  job: Job;

@Column({ 
  type: 'enum', 
  enum: JobStatus, 
  default: JobStatus.PENDING 
})
status: JobStatus;


  @CreateDateColumn()
  startTime: Date;

  @Column({ nullable: true })
  endTime: Date;

  @Column({ type: 'integer', nullable: true })
  durationMs: number;
  @Column({ type: 'jsonb', nullable: true })
  result: any; 

  @OneToMany(() => JobLog, log => log.schedule, {
        cascade: true, 
    })
  logs: JobLog[]; 
}