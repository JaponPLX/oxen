import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type UserRole = 'admin' | 'mesero';

// "user" es una palabra reservada en PostgreSQL.
@Entity('app_user')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  /** Siempre en minúsculas. */
  @Column('text', { unique: true })
  username!: string;

  @Column('text')
  name!: string;

  @Column('text')
  role!: UserRole;

  /** Hash de bcrypt. select: false evita que salga por error en una respuesta. */
  @Column('text', { name: 'password_hash', select: false })
  passwordHash!: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;
}
