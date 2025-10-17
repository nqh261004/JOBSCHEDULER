import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class Job {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({nullable: true
  }) 
  task_name: string;

  @Column()
  type: string;

  @Column({ type: 'jsonb', nullable: true })
  schedule_config: any;

  @Column({ type: 'jsonb', nullable: true })
  payload: any;

  @Column()
  status: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  created_at: Date;
}