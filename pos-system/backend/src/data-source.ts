import 'reflect-metadata';
import dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { CreateDishAndSale1766700000000 } from './migration/1766700000000-CreateDishAndSale';
import { Mesavia1767200000000 } from './migration/1767200000000-Mesavia';
import { FloorPlan1767300000000 } from './migration/1767300000000-FloorPlan';

dotenv.config();

const connection = process.env.DATABASE_URL
  ? { url: process.env.DATABASE_URL }
  : {
      host: process.env.DB_HOST || 'db',
      port: Number(process.env.DB_PORT) || 5432,
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME || 'mesavia',
    };

export const AppDataSource = new DataSource({
  type: 'postgres',
  ...connection,
  ssl: process.env.DB_SSL === 'true' ? true : undefined,
  migrations: [CreateDishAndSale1766700000000, Mesavia1767200000000, FloorPlan1767300000000],
  migrationsRun: true,
});
