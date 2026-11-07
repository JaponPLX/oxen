import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity()
export class Dish {
  @Column({ nullable: true })
  category?: string;

  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  name!: string;

  @Column('text', { nullable: true })
  description?: string;

  @Column('float')
  price!: number;

  @Column({ default: true })
  available!: boolean;
}

